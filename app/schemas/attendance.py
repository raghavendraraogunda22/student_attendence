from datetime import date, datetime
from typing import Optional

from pydantic import BaseModel, Field

from app.models.attendance import AttendanceSource, AttendanceStatus


class StudentAttendanceEntry(BaseModel):
    student_id: int
    status: AttendanceStatus
    remarks: Optional[str] = Field(None, max_length=255)


class BulkAttendanceMarkRequest(BaseModel):
    subject_id: int
    class_id: Optional[int] = None
    attendance_date: date
    entries: list[StudentAttendanceEntry] = Field(..., min_length=1)
    allow_update: bool = False


class AttendanceRecordOut(BaseModel):
    id: int
    student_id: int
    student_name: str
    roll_number: str
    subject_id: int
    subject_name: str
    subject_code: str
    class_id: Optional[int] = None
    class_name: Optional[str] = None
    date: date
    status: AttendanceStatus
    source: AttendanceSource
    remarks: Optional[str] = None
    marked_by_name: Optional[str] = None
    marked_at: datetime


class BulkMarkResponse(BaseModel):
    message: str
    created: int
    updated: int
    skipped_duplicates: int
    records: list[AttendanceRecordOut]


class QRGenerateRequest(BaseModel):
    subject_id: int
    class_id: Optional[int] = None
    session_date: Optional[date] = None
    expiry_minutes: int = Field(5, ge=1, le=60)


class QRSessionOut(BaseModel):
    id: int
    token: str
    subject_id: int
    subject_name: str
    subject_code: str
    class_id: Optional[int] = None
    class_name: Optional[str] = None
    faculty_name: Optional[str] = None
    session_date: date
    expires_at: datetime
    is_active: bool
    qr_image_base64: Optional[str] = None
    scanned_count: int = 0
    created_at: datetime


class QRScanRequest(BaseModel):
    token: str = Field(..., min_length=6)


class QRScanResponse(BaseModel):
    message: str
    record: AttendanceRecordOut


class SubjectAttendanceSummary(BaseModel):
    subject_id: int
    subject_name: str
    subject_code: str
    faculty_name: Optional[str] = None
    total_classes: int
    present: int
    late: int
    absent: int
    percentage: float
