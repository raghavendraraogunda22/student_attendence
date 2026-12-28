from datetime import date
from typing import Optional

from pydantic import BaseModel


class DailyTrendPoint(BaseModel):
    date: str
    present: int
    absent: int
    late: int
    total: int
    percentage: float


class SubjectReportRow(BaseModel):
    subject_id: int
    subject_code: str
    subject_name: str
    department_name: Optional[str] = None
    class_name: Optional[str] = None
    total_records: int
    present: int
    late: int
    absent: int
    percentage: float


class StudentReportRow(BaseModel):
    student_id: int
    roll_number: str
    student_name: str
    department_name: Optional[str] = None
    class_name: Optional[str] = None
    total_records: int
    present: int
    late: int
    absent: int
    percentage: float


class ReportSummaryResponse(BaseModel):
    period: str
    group_by: str
    start_date: date
    end_date: date
    total_records: int
    present_count: int
    absent_count: int
    late_count: int
    overall_percentage: float
    trend: list[DailyTrendPoint]
    student_rows: list[StudentReportRow]
    subject_rows: list[SubjectReportRow]
