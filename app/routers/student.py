from collections import defaultdict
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
from app.models.attendance import AttendanceRecord, AttendanceStatus
from app.models.user import Subject, User, UserRole
from app.services.attendance_service import (
    calculate_percentage,
    serialize_attendance_record,
)

router = APIRouter(
    prefix="/api/student",
    tags=["Student"],
    dependencies=[Depends(require_roles(UserRole.STUDENT))],
)


def _get_student_profile(db: Session, user: User) -> StudentProfile:
    sp = (
        db.query(StudentProfile)
        .options(
            joinedload(StudentProfile.user),
            joinedload(StudentProfile.department),
            joinedload(StudentProfile.classroom),
        )
        .filter(StudentProfile.user_id == user.id)
        .first()
    )
    if not sp:
        raise HTTPException(status_code=404, detail="Student profile not found")
    return sp


@router.get("/dashboard", summary="Student dashboard overview")
def get_student_dashboard(
    current_user: User = Depends(require_roles(UserRole.STUDENT)),
    db: Session = Depends(get_db),
):
    sp = _get_student_profile(db, current_user)
    records = (
        db.query(AttendanceRecord)
        .options(
            joinedload(AttendanceRecord.student).joinedload(StudentProfile.user),
            joinedload(AttendanceRecord.subject),
            joinedload(AttendanceRecord.classroom),
            joinedload(AttendanceRecord.marked_by_faculty).joinedload(FacultyProfile.user),
        )
        .filter(AttendanceRecord.student_id == sp.id)
        .order_by(AttendanceRecord.date.desc(), AttendanceRecord.marked_at.desc())
        .all()
    )

    total = len(records)
    present = sum(1 for r in records if r.status == AttendanceStatus.PRESENT)
    late = sum(1 for r in records if r.status == AttendanceStatus.LATE)
    absent = sum(1 for r in records if r.status == AttendanceStatus.ABSENT)
    overall_percentage = calculate_percentage(present, late, total)

    # Subject-wise breakdown
    class_subjects = (
        db.query(Subject)
        .options(
            joinedload(Subject.assignments)
            .joinedload(FacultySubjectAssignment.faculty)
            .joinedload(FacultyProfile.user)
        )
        .filter(Subject.class_id == sp.class_id)
        .all()
        if sp.class_id
        else []
    )

    subject_map: dict[int, dict] = {}
    for subj in class_subjects:
        fac_name = None
        if subj.assignments and subj.assignments[0].faculty:
            fac_name = subj.assignments[0].faculty.user.full_name
        subject_map[subj.id] = {
            "subject_id": subj.id,
            "subject_name": subj.name,
            "subject_code": subj.code,
            "faculty_name": fac_name,
            "total_classes": 0,
            "present": 0,
            "late": 0,
            "absent": 0,
        }

    for r in records:
        if r.subject_id not in subject_map:
            subject_map[r.subject_id] = {
                "subject_id": r.subject_id,
                "subject_name": r.subject.name if r.subject else "Unknown",
                "subject_code": r.subject.code if r.subject else "",
                "faculty_name": (
                    r.marked_by_faculty.user.full_name
                    if r.marked_by_faculty and r.marked_by_faculty.user
                    else None
                ),
                "total_classes": 0,
                "present": 0,
                "late": 0,
                "absent": 0,
            }
        subject_map[r.subject_id]["total_classes"] += 1
        subject_map[r.subject_id][r.status.value] += 1

    subject_summaries = []
    for vals in sorted(subject_map.values(), key=lambda x: x["subject_code"]):
        vals["percentage"] = calculate_percentage(
            vals["present"], vals["late"], vals["total_classes"]
        )
        subject_summaries.append(vals)

    # Trend for last 14 days
    start_date = date.today() - timedelta(days=13)
    trend_map: dict[str, dict[str, int]] = defaultdict(
        lambda: {"present": 0, "late": 0, "absent": 0, "total": 0}
    )
    for r in records:
        if r.date >= start_date:
            d_key = r.date.isoformat()
            trend_map[d_key]["total"] += 1
            trend_map[d_key][r.status.value] += 1

    trend = [
        {
            "date": k,
            **v,
            "percentage": calculate_percentage(v["present"], v["late"], v["total"]),
        }
        for k, v in sorted(trend_map.items())
    ]

    return {
        "profile": {
            "id": sp.id,
            "full_name": sp.user.full_name,
            "email": sp.user.email,
            "phone": sp.user.phone,
            "roll_number": sp.roll_number,
            "semester": sp.semester,
            "department_name": sp.department.name if sp.department else None,
            "class_name": (
                f"{sp.classroom.name} - {sp.classroom.section}" if sp.classroom else None
            ),
        },
        "overall": {
            "total_classes": total,
            "present": present,
            "late": late,
            "absent": absent,
            "percentage": overall_percentage,
        },
        "subjects": subject_summaries,
        "trend": trend,
        "recent_history": [serialize_attendance_record(r) for r in records[:8]],
    }


@router.get("/profile", summary="Get student profile")
def get_student_profile(
    current_user: User = Depends(require_roles(UserRole.STUDENT)),
    db: Session = Depends(get_db),
):
    sp = _get_student_profile(db, current_user)
    return {
        "id": sp.id,
        "user_id": sp.user_id,
        "full_name": sp.user.full_name,
        "email": sp.user.email,
        "phone": sp.user.phone,
        "roll_number": sp.roll_number,
        "semester": sp.semester,
        "department_id": sp.department_id,
        "department_name": sp.department.name if sp.department else None,
        "class_id": sp.class_id,
        "class_name": (
            f"{sp.classroom.name} - {sp.classroom.section}" if sp.classroom else None
        ),
        "created_at": sp.user.created_at,
    }


@router.get("/history", summary="Get student attendance history with optional filters")
def get_student_history(
    subject_id: Optional[int] = Query(None),
    status_filter: Optional[AttendanceStatus] = Query(None, alias="status"),
    current_user: User = Depends(require_roles(UserRole.STUDENT)),
    db: Session = Depends(get_db),
):
    sp = _get_student_profile(db, current_user)
    q = (
        db.query(AttendanceRecord)
        .options(
            joinedload(AttendanceRecord.student).joinedload(StudentProfile.user),
            joinedload(AttendanceRecord.subject),
            joinedload(AttendanceRecord.classroom),
            joinedload(AttendanceRecord.marked_by_faculty).joinedload(FacultyProfile.user),
        )
        .filter(AttendanceRecord.student_id == sp.id)
    )
    if subject_id:
        q = q.filter(AttendanceRecord.subject_id == subject_id)
    if status_filter:
        q = q.filter(AttendanceRecord.status == status_filter)
    records = q.order_by(AttendanceRecord.date.desc(), AttendanceRecord.marked_at.desc()).all()
    return [serialize_attendance_record(r) for r in records]
