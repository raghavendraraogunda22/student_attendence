from datetime import date, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload

from app.core.deps import require_roles
from app.db.session import get_db
from app.models.academics import (
    FacultyProfile,
    FacultySubjectAssignment,
    StudentProfile,
)
from app.models.attendance import AttendanceRecord, AttendanceStatus, QRSession
from app.models.user import Subject, User, UserRole
from app.services.attendance_service import (
    calculate_percentage,
    get_student_overall_stats,
    serialize_attendance_record,
)

router = APIRouter(
    prefix="/api/faculty",
    tags=["Faculty"],
    dependencies=[Depends(require_roles(UserRole.FACULTY, UserRole.ADMIN))],
)


def _get_faculty_profile(db: Session, user: User) -> FacultyProfile:
    fp = db.query(FacultyProfile).filter(FacultyProfile.user_id == user.id).first()
    if not fp:
        raise HTTPException(status_code=404, detail="Faculty profile not found")
    return fp


@router.get("/dashboard", summary="Faculty dashboard statistics")
def get_faculty_dashboard(
    current_user: User = Depends(require_roles(UserRole.FACULTY)),
    db: Session = Depends(get_db),
):
    fp = _get_faculty_profile(db, current_user)
    assignments = (
        db.query(FacultySubjectAssignment)
        .options(
            joinedload(FacultySubjectAssignment.subject).joinedload(Subject.department),
            joinedload(FacultySubjectAssignment.classroom),
        )
        .filter(FacultySubjectAssignment.faculty_id == fp.id)
        .all()
    )
    subject_ids = [a.subject_id for a in assignments]
    class_ids = list({a.class_id for a in assignments if a.class_id})

    student_count = 0
    if class_ids:
        student_count = (
            db.query(StudentProfile)
            .filter(StudentProfile.class_id.in_(class_ids))
            .count()
        )

    records = []
    if subject_ids:
        records = (
            db.query(AttendanceRecord)
            .options(
                joinedload(AttendanceRecord.student).joinedload(StudentProfile.user),
                joinedload(AttendanceRecord.subject),
                joinedload(AttendanceRecord.classroom),
                joinedload(AttendanceRecord.marked_by_faculty).joinedload(FacultyProfile.user),
            )
            .filter(AttendanceRecord.subject_id.in_(subject_ids))
            .order_by(AttendanceRecord.marked_at.desc())
            .all()
        )

    total = len(records)
    present = sum(1 for r in records if r.status == AttendanceStatus.PRESENT)
    late = sum(1 for r in records if r.status == AttendanceStatus.LATE)
    absent = sum(1 for r in records if r.status == AttendanceStatus.ABSENT)

    today = date.today()
    today_records = [r for r in records if r.date == today]
    active_qr_count = (
        db.query(QRSession)
        .filter(QRSession.faculty_id == fp.id, QRSession.is_active == True)
        .count()
    )

    subject_breakdown = []
    for a in assignments:
        s_recs = [r for r in records if r.subject_id == a.subject_id]
        sp = sum(1 for r in s_recs if r.status == AttendanceStatus.PRESENT)
        sl = sum(1 for r in s_recs if r.status == AttendanceStatus.LATE)
        st = len(s_recs)
        subject_breakdown.append(
            {
                "subject_id": a.subject_id,
                "subject_name": a.subject.name,
                "subject_code": a.subject.code,
                "class_id": a.class_id,
                "class_name": (
                    f"{a.classroom.name} - {a.classroom.section}" if a.classroom else None
                ),
                "total_records": st,
                "attendance_percentage": calculate_percentage(sp, sl, st),
            }
        )

    start_date = today - timedelta(days=13)
    trend_map: dict[str, dict[str, int]] = {}
    for r in records:
        if r.date >= start_date:
            key = r.date.isoformat()
            if key not in trend_map:
                trend_map[key] = {"present": 0, "late": 0, "absent": 0, "total": 0}
            trend_map[key]["total"] += 1
            trend_map[key][r.status.value] += 1

    trend = [
        {
            "date": k,
            **v,
            "percentage": calculate_percentage(v["present"], v["late"], v["total"]),
        }
        for k, v in sorted(trend_map.items())
    ]

    return {
        "counts": {
            "assigned_subjects": len(assignments),
            "students": student_count,
            "today_marked": len(today_records),
            "active_qr_sessions": active_qr_count,
        },
        "attendance": {
            "total_records": total,
            "present": present,
            "late": late,
            "absent": absent,
            "overall_percentage": calculate_percentage(present, late, total),
        },
        "subject_breakdown": subject_breakdown,
        "trend": trend,
        "recent_attendance": [serialize_attendance_record(r) for r in records[:10]],
    }


@router.get("/subjects", summary="List subjects assigned to the logged-in faculty")
def get_faculty_subjects(
    current_user: User = Depends(require_roles(UserRole.FACULTY)),
    db: Session = Depends(get_db),
):
    fp = _get_faculty_profile(db, current_user)
    assignments = (
        db.query(FacultySubjectAssignment)
        .options(
            joinedload(FacultySubjectAssignment.subject).joinedload(Subject.department),
            joinedload(FacultySubjectAssignment.classroom),
        )
        .filter(FacultySubjectAssignment.faculty_id == fp.id)
        .all()
    )
    results = []
    for a in assignments:
        s = a.subject
        student_count = 0
        if a.class_id:
            student_count = (
                db.query(StudentProfile).filter(StudentProfile.class_id == a.class_id).count()
            )
        results.append(
            {
                "assignment_id": a.id,
                "subject_id": s.id,
                "subject_name": s.name,
                "subject_code": s.code,
                "credits": s.credits,
                "semester": s.semester,
                "department_name": s.department.name if s.department else None,
                "class_id": a.class_id,
                "class_name": (
                    f"{a.classroom.name} - {a.classroom.section}" if a.classroom else None
                ),
                "student_count": student_count,
            }
        )
    return results


@router.get("/students", summary="List students for a faculty's assigned subject/class")
def get_faculty_students(
    subject_id: Optional[int] = Query(None),
    class_id: Optional[int] = Query(None),
    current_user: User = Depends(require_roles(UserRole.FACULTY, UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    q = (
        db.query(StudentProfile)
        .join(User, StudentProfile.user_id == User.id)
        .options(
            joinedload(StudentProfile.user),
            joinedload(StudentProfile.department),
            joinedload(StudentProfile.classroom),
        )
    )

    if current_user.role == UserRole.FACULTY:
        fp = _get_faculty_profile(db, current_user)
        assignments = (
            db.query(FacultySubjectAssignment)
            .filter(FacultySubjectAssignment.faculty_id == fp.id)
            .all()
        )
        if subject_id:
            matching = [a for a in assignments if a.subject_id == subject_id]
            if not matching:
                raise HTTPException(status_code=403, detail="You are not assigned to this subject")
            target_class_ids = [a.class_id for a in matching if a.class_id]
            if target_class_ids:
                q = q.filter(StudentProfile.class_id.in_(target_class_ids))
        elif class_id:
            q = q.filter(StudentProfile.class_id == class_id)
        else:
            allowed_class_ids = list({a.class_id for a in assignments if a.class_id})
            if not allowed_class_ids:
                return []
            q = q.filter(StudentProfile.class_id.in_(allowed_class_ids))
    else:
        if class_id:
            q = q.filter(StudentProfile.class_id == class_id)

    students = q.order_by(StudentProfile.roll_number.asc()).all()
    results = []
    for sp in students:
        stats = get_student_overall_stats(db, sp.id)
        results.append(
            {
                "id": sp.id,
                "user_id": sp.user_id,
                "full_name": sp.user.full_name,
                "email": sp.user.email,
                "roll_number": sp.roll_number,
                "semester": sp.semester,
                "department_name": sp.department.name if sp.department else None,
                "class_id": sp.class_id,
                "class_name": (
                    f"{sp.classroom.name} - {sp.classroom.section}" if sp.classroom else None
                ),
                "attendance_percentage": stats["percentage"],
            }
        )
    return results
