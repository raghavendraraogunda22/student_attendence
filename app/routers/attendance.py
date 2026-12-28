from datetime import date, datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload

from app.core.deps import get_current_user, require_roles
from app.db.session import get_db
from app.models.academics import (
    FacultyProfile,
    FacultySubjectAssignment,
    StudentProfile,
)
from app.models.attendance import (
    AttendanceRecord,
    AttendanceSource,
    AttendanceStatus,
    QRSession,
)
from app.models.user import Subject, User, UserRole
from app.schemas.attendance import (
    AttendanceRecordOut,
    BulkAttendanceMarkRequest,
    BulkMarkResponse,
    QRGenerateRequest,
    QRScanRequest,
    QRScanResponse,
    QRSessionOut,
)
from app.services.attendance_service import (
    generate_qr_token,
    serialize_attendance_record,
    serialize_qr_session,
)

router = APIRouter(prefix="/api/attendance", tags=["Attendance & QR"])


@router.get("/records", response_model=list[AttendanceRecordOut], summary="List attendance records with filters")
def list_attendance_records(
    subject_id: Optional[int] = Query(None),
    class_id: Optional[int] = Query(None),
    student_id: Optional[int] = Query(None),
    attendance_date: Optional[date] = Query(None),
    status_filter: Optional[AttendanceStatus] = Query(None, alias="status"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(AttendanceRecord).options(
        joinedload(AttendanceRecord.student).joinedload(StudentProfile.user),
        joinedload(AttendanceRecord.subject),
        joinedload(AttendanceRecord.classroom),
        joinedload(AttendanceRecord.marked_by_faculty).joinedload(FacultyProfile.user),
    )

    if current_user.role == UserRole.STUDENT:
        sp = db.query(StudentProfile).filter(StudentProfile.user_id == current_user.id).first()
        if not sp:
            return []
        q = q.filter(AttendanceRecord.student_id == sp.id)
    elif current_user.role == UserRole.FACULTY:
        fp = db.query(FacultyProfile).filter(FacultyProfile.user_id == current_user.id).first()
        if not fp:
            return []
        assigned_ids = [
            a.subject_id
            for a in db.query(FacultySubjectAssignment)
            .filter(FacultySubjectAssignment.faculty_id == fp.id)
            .all()
        ]
        if not assigned_ids:
            return []
        q = q.filter(AttendanceRecord.subject_id.in_(assigned_ids))

    if subject_id:
        q = q.filter(AttendanceRecord.subject_id == subject_id)
    if class_id:
        q = q.filter(AttendanceRecord.class_id == class_id)
    if student_id and current_user.role != UserRole.STUDENT:
        q = q.filter(AttendanceRecord.student_id == student_id)
    if attendance_date:
        q = q.filter(AttendanceRecord.date == attendance_date)
    if status_filter:
        q = q.filter(AttendanceRecord.status == status_filter)

    records = q.order_by(AttendanceRecord.date.desc(), AttendanceRecord.marked_at.desc()).limit(500).all()
    return [serialize_attendance_record(r) for r in records]


@router.post("/mark", response_model=BulkMarkResponse, summary="Mark manual attendance (bulk)")
def mark_manual_attendance(
    payload: BulkAttendanceMarkRequest,
    current_user: User = Depends(require_roles(UserRole.FACULTY, UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    subj = db.query(Subject).filter(Subject.id == payload.subject_id).first()
    if not subj:
        raise HTTPException(status_code=404, detail="Subject not found")

    marked_by_faculty_id = None
    if current_user.role == UserRole.FACULTY:
        fp = db.query(FacultyProfile).filter(FacultyProfile.user_id == current_user.id).first()
        if not fp:
            raise HTTPException(status_code=404, detail="Faculty profile not found")
        assigned = (
            db.query(FacultySubjectAssignment)
            .filter(
                FacultySubjectAssignment.faculty_id == fp.id,
                FacultySubjectAssignment.subject_id == subj.id,
            )
            .first()
        )
        if not assigned:
            raise HTTPException(
                status_code=403,
                detail="You are not assigned to mark attendance for this subject",
            )
        marked_by_faculty_id = fp.id

    created = 0
    updated = 0
    skipped = 0
    saved_ids: list[int] = []

    for entry in payload.entries:
        sp = db.query(StudentProfile).filter(StudentProfile.id == entry.student_id).first()
        if not sp:
            continue

        existing = (
            db.query(AttendanceRecord)
            .filter(
                AttendanceRecord.student_id == sp.id,
                AttendanceRecord.subject_id == subj.id,
                AttendanceRecord.date == payload.attendance_date,
            )
            .first()
        )
        if existing:
            if payload.allow_update:
                existing.status = entry.status
                existing.remarks = entry.remarks
                existing.source = AttendanceSource.MANUAL
                existing.marked_by_faculty_id = marked_by_faculty_id
                existing.marked_at = datetime.now(timezone.utc)
                updated += 1
                saved_ids.append(existing.id)
            else:
                skipped += 1
                saved_ids.append(existing.id)
        else:
            rec = AttendanceRecord(
                student_id=sp.id,
                subject_id=subj.id,
                class_id=payload.class_id or sp.class_id or subj.class_id,
                marked_by_faculty_id=marked_by_faculty_id,
                date=payload.attendance_date,
                status=entry.status,
                source=AttendanceSource.MANUAL,
                remarks=entry.remarks,
            )
            db.add(rec)
            db.flush()
            created += 1
            saved_ids.append(rec.id)

    db.commit()

    records = (
        db.query(AttendanceRecord)
        .options(
            joinedload(AttendanceRecord.student).joinedload(StudentProfile.user),
            joinedload(AttendanceRecord.subject),
            joinedload(AttendanceRecord.classroom),
            joinedload(AttendanceRecord.marked_by_faculty).joinedload(FacultyProfile.user),
        )
        .filter(AttendanceRecord.id.in_(saved_ids))
        .all()
        if saved_ids
        else []
    )

    msg = f"Saved attendance: {created} created"
    if updated:
        msg += f", {updated} updated"
    if skipped:
        msg += f", {skipped} duplicate(s) skipped"

    return BulkMarkResponse(
        message=msg,
        created=created,
        updated=updated,
        skipped_duplicates=skipped,
        records=[serialize_attendance_record(r) for r in records],
    )


@router.post("/qr/generate", response_model=QRSessionOut, status_code=status.HTTP_201_CREATED, summary="Generate a time-limited QR code for attendance")
def generate_qr_session(
    payload: QRGenerateRequest,
    current_user: User = Depends(require_roles(UserRole.FACULTY, UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    subj = db.query(Subject).filter(Subject.id == payload.subject_id).first()
    if not subj:
        raise HTTPException(status_code=404, detail="Subject not found")

    faculty_id = None
    if current_user.role == UserRole.FACULTY:
        fp = db.query(FacultyProfile).filter(FacultyProfile.user_id == current_user.id).first()
        if not fp:
            raise HTTPException(status_code=404, detail="Faculty profile not found")
        assigned = (
            db.query(FacultySubjectAssignment)
            .filter(
                FacultySubjectAssignment.faculty_id == fp.id,
                FacultySubjectAssignment.subject_id == subj.id,
            )
            .first()
        )
        if not assigned:
            raise HTTPException(
                status_code=403,
                detail="You are not assigned to this subject",
            )
        faculty_id = fp.id

    token = generate_qr_token()
    session_date = payload.session_date or date.today()
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=payload.expiry_minutes)

    qr_session = QRSession(
        token=token,
        subject_id=subj.id,
        class_id=payload.class_id or subj.class_id,
        faculty_id=faculty_id,
        session_date=session_date,
        expires_at=expires_at,
        is_active=True,
    )
    db.add(qr_session)
    db.commit()
    db.refresh(qr_session)

    loaded = (
        db.query(QRSession)
        .options(
            joinedload(QRSession.subject),
            joinedload(QRSession.classroom),
            joinedload(QRSession.faculty).joinedload(FacultyProfile.user),
            joinedload(QRSession.attendance_records),
        )
        .filter(QRSession.id == qr_session.id)
        .first()
    )
    return serialize_qr_session(loaded, include_image=True)


@router.get("/qr/sessions", response_model=list[QRSessionOut], summary="List generated QR sessions")
def list_qr_sessions(
    current_user: User = Depends(require_roles(UserRole.FACULTY, UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    q = db.query(QRSession).options(
        joinedload(QRSession.subject),
        joinedload(QRSession.classroom),
        joinedload(QRSession.faculty).joinedload(FacultyProfile.user),
        joinedload(QRSession.attendance_records),
    )
    if current_user.role == UserRole.FACULTY:
        fp = db.query(FacultyProfile).filter(FacultyProfile.user_id == current_user.id).first()
        if not fp:
            return []
        q = q.filter(QRSession.faculty_id == fp.id)

    sessions = q.order_by(QRSession.created_at.desc()).limit(25).all()
    return [serialize_qr_session(s, include_image=True) for s in sessions]


@router.post("/qr/{session_id}/close", summary="Deactivate an active QR session")
def close_qr_session(
    session_id: int,
    current_user: User = Depends(require_roles(UserRole.FACULTY, UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    qr_session = db.query(QRSession).filter(QRSession.id == session_id).first()
    if not qr_session:
        raise HTTPException(status_code=404, detail="QR session not found")
    if current_user.role == UserRole.FACULTY:
        fp = db.query(FacultyProfile).filter(FacultyProfile.user_id == current_user.id).first()
        if not fp or qr_session.faculty_id != fp.id:
            raise HTTPException(status_code=403, detail="Not allowed to close this QR session")
    qr_session.is_active = False
    db.commit()
    return {"message": "QR session closed successfully"}


@router.post("/qr/scan", response_model=QRScanResponse, summary="Student scans a QR code token to mark attendance")
def scan_qr_code(
    payload: QRScanRequest,
    current_user: User = Depends(require_roles(UserRole.STUDENT)),
    db: Session = Depends(get_db),
):
    token = payload.token.strip()
    sp = db.query(StudentProfile).filter(StudentProfile.user_id == current_user.id).first()
    if not sp:
        raise HTTPException(status_code=404, detail="Student profile not found")

    qr_session = (
        db.query(QRSession)
        .options(joinedload(QRSession.subject))
        .filter(QRSession.token == token)
        .first()
    )
    if not qr_session:
        raise HTTPException(status_code=404, detail="Invalid QR code token")

    if not qr_session.is_active:
        raise HTTPException(status_code=400, detail="This QR session has been closed")

    expires_at = qr_session.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if datetime.now(timezone.utc) > expires_at:
        qr_session.is_active = False
        db.commit()
        raise HTTPException(status_code=400, detail="This QR code has expired")

    # Ensure student belongs to the session's class if specified
    if qr_session.class_id and sp.class_id and qr_session.class_id != sp.class_id:
        raise HTTPException(
            status_code=403,
            detail="You are not enrolled in the class for this QR session",
        )

    # Duplicate check
    existing = (
        db.query(AttendanceRecord)
        .filter(
            AttendanceRecord.student_id == sp.id,
            AttendanceRecord.subject_id == qr_session.subject_id,
            AttendanceRecord.date == qr_session.session_date,
        )
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Attendance already marked as '{existing.status.value}' for {qr_session.subject.name} on {qr_session.session_date}",
        )

    rec = AttendanceRecord(
        student_id=sp.id,
        subject_id=qr_session.subject_id,
        class_id=qr_session.class_id or sp.class_id,
        marked_by_faculty_id=qr_session.faculty_id,
        qr_session_id=qr_session.id,
        date=qr_session.session_date,
        status=AttendanceStatus.PRESENT,
        source=AttendanceSource.QR,
        remarks="Marked via QR scan",
    )
    db.add(rec)
    db.commit()

    loaded = (
        db.query(AttendanceRecord)
        .options(
            joinedload(AttendanceRecord.student).joinedload(StudentProfile.user),
            joinedload(AttendanceRecord.subject),
            joinedload(AttendanceRecord.classroom),
            joinedload(AttendanceRecord.marked_by_faculty).joinedload(FacultyProfile.user),
        )
        .filter(AttendanceRecord.id == rec.id)
        .first()
    )
    return QRScanResponse(
        message=f"Attendance marked as Present for {qr_session.subject.name}!",
        record=serialize_attendance_record(loaded),
    )
