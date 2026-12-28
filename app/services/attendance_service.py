import base64
import io
import secrets
from datetime import datetime, timezone

import qrcode
from sqlalchemy.orm import Session

from app.models.attendance import AttendanceRecord, AttendanceStatus, QRSession


def calculate_percentage(present: int, late: int, total: int) -> float:
    """Late counts as attended (0.75 or 1.0 depending on policy; here attended = present + late)."""
    if total <= 0:
        return 0.0
    return round(((present + late) / total) * 100.0, 2)


def generate_qr_token() -> str:
    return f"ATD-{secrets.token_urlsafe(12)}"


def generate_qr_base64(data: str) -> str:
    qr = qrcode.QRCode(
        version=1,
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=8,
        border=2,
    )
    qr.add_data(data)
    qr.make(fit=True)
    img = qr.make_image(fill_color="#0f172a", back_color="#ffffff")
    buffer = io.BytesIO()
    img.save(buffer, format="PNG")
    encoded = base64.b64encode(buffer.getvalue()).decode("utf-8")
    return f"data:image/png;base64,{encoded}"


def get_student_overall_stats(db: Session, student_id: int) -> dict:
    records = (
        db.query(AttendanceRecord)
        .filter(AttendanceRecord.student_id == student_id)
        .all()
    )
    total = len(records)
    present = sum(1 for r in records if r.status == AttendanceStatus.PRESENT)
    late = sum(1 for r in records if r.status == AttendanceStatus.LATE)
    absent = sum(1 for r in records if r.status == AttendanceStatus.ABSENT)
    return {
        "total": total,
        "present": present,
        "late": late,
        "absent": absent,
        "percentage": calculate_percentage(present, late, total),
    }


def serialize_attendance_record(record: AttendanceRecord) -> dict:
    student = record.student
    subject = record.subject
    classroom = record.classroom
    faculty = record.marked_by_faculty
    return {
        "id": record.id,
        "student_id": record.student_id,
        "student_name": student.user.full_name if student and student.user else "Unknown",
        "roll_number": student.roll_number if student else "",
        "subject_id": record.subject_id,
        "subject_name": subject.name if subject else "Unknown",
        "subject_code": subject.code if subject else "",
        "class_id": record.class_id,
        "class_name": f"{classroom.name} - {classroom.section}" if classroom else None,
        "date": record.date,
        "status": record.status,
        "source": record.source,
        "remarks": record.remarks,
        "marked_by_name": faculty.user.full_name if faculty and faculty.user else None,
        "marked_at": record.marked_at,
    }


def serialize_qr_session(session: QRSession, include_image: bool = True) -> dict:
    now = datetime.now(timezone.utc)
    expires_at = session.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    is_valid_active = session.is_active and expires_at > now
    classroom = session.classroom
    return {
        "id": session.id,
        "token": session.token,
        "subject_id": session.subject_id,
        "subject_name": session.subject.name if session.subject else "Unknown",
        "subject_code": session.subject.code if session.subject else "",
        "class_id": session.class_id,
        "class_name": f"{classroom.name} - {classroom.section}" if classroom else None,
        "faculty_name": (
            session.faculty.user.full_name
            if session.faculty and session.faculty.user
            else None
        ),
        "session_date": session.session_date,
        "expires_at": expires_at,
        "is_active": is_valid_active,
        "qr_image_base64": generate_qr_base64(session.token) if include_image else None,
        "scanned_count": len(session.attendance_records) if session.attendance_records else 0,
        "created_at": session.created_at,
    }
