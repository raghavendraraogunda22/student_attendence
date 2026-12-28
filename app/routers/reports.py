from datetime import date
from typing import Literal, Optional

from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.core.deps import require_roles
from app.db.session import get_db
from app.models.academics import FacultyProfile
from app.models.user import User, UserRole
from app.schemas.report import ReportSummaryResponse
from app.services.report_service import (
    build_report_data,
    export_report_excel,
    export_report_pdf,
)

router = APIRouter(
    prefix="/api/reports",
    tags=["Reports"],
    dependencies=[Depends(require_roles(UserRole.ADMIN, UserRole.FACULTY))],
)


def _resolve_faculty_scope(current_user: User, db: Session) -> Optional[int]:
    if current_user.role == UserRole.FACULTY:
        fp = db.query(FacultyProfile).filter(FacultyProfile.user_id == current_user.id).first()
        return fp.id if fp else -1
    return None


@router.get("/summary", response_model=ReportSummaryResponse, summary="Get attendance report summary")
def get_report_summary(
    period: Literal["daily", "weekly", "monthly", "custom"] = Query("monthly"),
    group_by: Literal["subject", "student"] = Query("subject"),
    start_date: Optional[date] = Query(None),
    end_date: Optional[date] = Query(None),
    department_id: Optional[int] = Query(None),
    class_id: Optional[int] = Query(None),
    subject_id: Optional[int] = Query(None),
    student_id: Optional[int] = Query(None),
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.FACULTY)),
    db: Session = Depends(get_db),
):
    faculty_scope = _resolve_faculty_scope(current_user, db)
    return build_report_data(
        db=db,
        period=period,
        group_by=group_by,
        start_date=start_date,
        end_date=end_date,
        department_id=department_id,
        class_id=class_id,
        subject_id=subject_id,
        student_id=student_id,
        faculty_id=faculty_scope,
    )


@router.get("/export/pdf", summary="Export attendance report as PDF")
def export_pdf(
    period: Literal["daily", "weekly", "monthly", "custom"] = Query("monthly"),
    group_by: Literal["subject", "student"] = Query("subject"),
    start_date: Optional[date] = Query(None),
    end_date: Optional[date] = Query(None),
    department_id: Optional[int] = Query(None),
    class_id: Optional[int] = Query(None),
    subject_id: Optional[int] = Query(None),
    student_id: Optional[int] = Query(None),
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.FACULTY)),
    db: Session = Depends(get_db),
):
    faculty_scope = _resolve_faculty_scope(current_user, db)
    report = build_report_data(
        db=db,
        period=period,
        group_by=group_by,
        start_date=start_date,
        end_date=end_date,
        department_id=department_id,
        class_id=class_id,
        subject_id=subject_id,
        student_id=student_id,
        faculty_id=faculty_scope,
    )
    pdf_bytes = export_report_pdf(report)
    filename = f"attendify_{period}_{group_by}_report.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/export/excel", summary="Export attendance report as Excel (.xlsx)")
def export_excel(
    period: Literal["daily", "weekly", "monthly", "custom"] = Query("monthly"),
    group_by: Literal["subject", "student"] = Query("subject"),
    start_date: Optional[date] = Query(None),
    end_date: Optional[date] = Query(None),
    department_id: Optional[int] = Query(None),
    class_id: Optional[int] = Query(None),
    subject_id: Optional[int] = Query(None),
    student_id: Optional[int] = Query(None),
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.FACULTY)),
    db: Session = Depends(get_db),
):
    faculty_scope = _resolve_faculty_scope(current_user, db)
    report = build_report_data(
        db=db,
        period=period,
        group_by=group_by,
        start_date=start_date,
        end_date=end_date,
        department_id=department_id,
        class_id=class_id,
        subject_id=subject_id,
        student_id=student_id,
        faculty_id=faculty_scope,
    )
    xlsx_bytes = export_report_excel(report)
    filename = f"attendify_{period}_{group_by}_report.xlsx"
    return Response(
        content=xlsx_bytes,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
