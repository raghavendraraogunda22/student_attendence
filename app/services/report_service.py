import io
from collections import defaultdict
from datetime import date, timedelta
from typing import Optional

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from reportlab.lib import colors
from reportlab.lib.pagesizes import landscape, letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from sqlalchemy.orm import Session, joinedload

from app.models.academics import FacultySubjectAssignment, StudentProfile
from app.models.attendance import AttendanceRecord, AttendanceStatus
from app.models.user import Subject
from app.services.attendance_service import calculate_percentage


def resolve_date_range(
    period: str,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
) -> tuple[date, date]:
    today = date.today()
    if start_date and end_date:
        return start_date, end_date
    if period == "daily":
        return today, today
    if period == "weekly":
        return today - timedelta(days=6), today
    if period == "monthly":
        return today - timedelta(days=29), today
    return today - timedelta(days=29), today


def build_report_data(
    db: Session,
    period: str = "monthly",
    group_by: str = "subject",
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    department_id: Optional[int] = None,
    class_id: Optional[int] = None,
    subject_id: Optional[int] = None,
    student_id: Optional[int] = None,
    faculty_id: Optional[int] = None,
) -> dict:
    s_date, e_date = resolve_date_range(period, start_date, end_date)

    query = (
        db.query(AttendanceRecord)
        .options(
            joinedload(AttendanceRecord.student).joinedload(StudentProfile.user),
            joinedload(AttendanceRecord.student).joinedload(StudentProfile.department),
            joinedload(AttendanceRecord.student).joinedload(StudentProfile.classroom),
            joinedload(AttendanceRecord.subject).joinedload(Subject.department),
            joinedload(AttendanceRecord.subject).joinedload(Subject.classroom),
            joinedload(AttendanceRecord.classroom),
        )
        .filter(AttendanceRecord.date >= s_date, AttendanceRecord.date <= e_date)
    )

    if faculty_id is not None:
        assigned_subject_ids = [
            a.subject_id
            for a in db.query(FacultySubjectAssignment)
            .filter(FacultySubjectAssignment.faculty_id == faculty_id)
            .all()
        ]
        if not assigned_subject_ids:
            return {
                "period": period,
                "group_by": group_by,
                "start_date": s_date,
                "end_date": e_date,
                "total_records": 0,
                "present_count": 0,
                "absent_count": 0,
                "late_count": 0,
                "overall_percentage": 0.0,
                "trend": [],
                "student_rows": [],
                "subject_rows": [],
            }
        query = query.filter(AttendanceRecord.subject_id.in_(assigned_subject_ids))

    if department_id is not None:
        query = query.join(Subject, AttendanceRecord.subject_id == Subject.id).filter(
            Subject.department_id == department_id
        )
    if class_id is not None:
        query = query.filter(AttendanceRecord.class_id == class_id)
    if subject_id is not None:
        query = query.filter(AttendanceRecord.subject_id == subject_id)
    if student_id is not None:
        query = query.filter(AttendanceRecord.student_id == student_id)

    records = query.order_by(AttendanceRecord.date.asc()).all()

    total_records = len(records)
    present_count = sum(1 for r in records if r.status == AttendanceStatus.PRESENT)
    absent_count = sum(1 for r in records if r.status == AttendanceStatus.ABSENT)
    late_count = sum(1 for r in records if r.status == AttendanceStatus.LATE)
    overall_percentage = calculate_percentage(present_count, late_count, total_records)

    # Trend by date
    by_date: dict[str, dict[str, int]] = defaultdict(
        lambda: {"present": 0, "absent": 0, "late": 0, "total": 0}
    )
    by_student: dict[int, dict] = {}
    by_subject: dict[int, dict] = {}

    for rec in records:
        d_key = rec.date.isoformat()
        by_date[d_key]["total"] += 1
        by_date[d_key][rec.status.value] += 1

        st = rec.student
        if st:
            if st.id not in by_student:
                by_student[st.id] = {
                    "student_id": st.id,
                    "roll_number": st.roll_number,
                    "student_name": st.user.full_name if st.user else "Unknown",
                    "department_name": st.department.name if st.department else None,
                    "class_name": (
                        f"{st.classroom.name} - {st.classroom.section}"
                        if st.classroom
                        else None
                    ),
                    "total_records": 0,
                    "present": 0,
                    "late": 0,
                    "absent": 0,
                }
            by_student[st.id]["total_records"] += 1
            by_student[st.id][rec.status.value] += 1

        sb = rec.subject
        if sb:
            if sb.id not in by_subject:
                by_subject[sb.id] = {
                    "subject_id": sb.id,
                    "subject_code": sb.code,
                    "subject_name": sb.name,
                    "department_name": sb.department.name if sb.department else None,
                    "class_name": (
                        f"{sb.classroom.name} - {sb.classroom.section}"
                        if sb.classroom
                        else None
                    ),
                    "total_records": 0,
                    "present": 0,
                    "late": 0,
                    "absent": 0,
                }
            by_subject[sb.id]["total_records"] += 1
            by_subject[sb.id][rec.status.value] += 1

    trend = []
    for d_key in sorted(by_date.keys()):
        d_vals = by_date[d_key]
        trend.append(
            {
                "date": d_key,
                "present": d_vals["present"],
                "absent": d_vals["absent"],
                "late": d_vals["late"],
                "total": d_vals["total"],
                "percentage": calculate_percentage(
                    d_vals["present"], d_vals["late"], d_vals["total"]
                ),
            }
        )

    student_rows = []
    for vals in sorted(by_student.values(), key=lambda x: x["roll_number"]):
        vals["percentage"] = calculate_percentage(
            vals["present"], vals["late"], vals["total_records"]
        )
        student_rows.append(vals)

    subject_rows = []
    for vals in sorted(by_subject.values(), key=lambda x: x["subject_code"]):
        vals["percentage"] = calculate_percentage(
            vals["present"], vals["late"], vals["total_records"]
        )
        subject_rows.append(vals)

    return {
        "period": period,
        "group_by": group_by,
        "start_date": s_date,
        "end_date": e_date,
        "total_records": total_records,
        "present_count": present_count,
        "absent_count": absent_count,
        "late_count": late_count,
        "overall_percentage": overall_percentage,
        "trend": trend,
        "student_rows": student_rows,
        "subject_rows": subject_rows,
    }


def export_report_pdf(report: dict) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=landscape(letter),
        leftMargin=0.5 * inch,
        rightMargin=0.5 * inch,
        topMargin=0.5 * inch,
        bottomMargin=0.5 * inch,
    )
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "TitleStyle",
        parent=styles["Heading1"],
        textColor=colors.HexColor("#1e293b"),
        spaceAfter=6,
    )
    sub_style = ParagraphStyle(
        "SubStyle",
        parent=styles["Normal"],
        textColor=colors.HexColor("#475569"),
        spaceAfter=12,
    )

    elements = [
        Paragraph("Attendify - Attendance Report", title_style),
        Paragraph(
            f"Period: {report['period'].title()} ({report['start_date']} to {report['end_date']}) "
            f"| Group By: {report['group_by'].title()} "
            f"| Total Records: {report['total_records']} "
            f"| Overall Attendance: {report['overall_percentage']}%",
            sub_style,
        ),
    ]

    summary_data = [
        ["Total Records", "Present", "Late", "Absent", "Overall %"],
        [
            str(report["total_records"]),
            str(report["present_count"]),
            str(report["late_count"]),
            str(report["absent_count"]),
            f"{report['overall_percentage']}%",
        ],
    ]
    summary_table = Table(summary_data, colWidths=[1.8 * inch] * 5)
    summary_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#4f46e5")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
                ("BACKGROUND", (0, 1), (-1, 1), colors.HexColor("#f8fafc")),
                ("PADDING", (0, 0), (-1, -1), 8),
            ]
        )
    )
    elements.append(summary_table)
    elements.append(Spacer(1, 18))

    if report["group_by"] == "student":
        headers = ["Roll No", "Student Name", "Department", "Class", "Total", "Present", "Late", "Absent", "Attendance %"]
        rows = [
            [
                r["roll_number"],
                r["student_name"],
                r["department_name"] or "-",
                r["class_name"] or "-",
                str(r["total_records"]),
                str(r["present"]),
                str(r["late"]),
                str(r["absent"]),
                f"{r['percentage']}%",
            ]
            for r in report["student_rows"]
        ]
        col_widths = [1.0 * inch, 1.8 * inch, 1.5 * inch, 1.4 * inch, 0.7 * inch, 0.8 * inch, 0.6 * inch, 0.8 * inch, 1.1 * inch]
    else:
        headers = ["Code", "Subject Name", "Department", "Class", "Total", "Present", "Late", "Absent", "Attendance %"]
        rows = [
            [
                r["subject_code"],
                r["subject_name"],
                r["department_name"] or "-",
                r["class_name"] or "-",
                str(r["total_records"]),
                str(r["present"]),
                str(r["late"]),
                str(r["absent"]),
                f"{r['percentage']}%",
            ]
            for r in report["subject_rows"]
        ]
        col_widths = [1.0 * inch, 2.0 * inch, 1.4 * inch, 1.3 * inch, 0.7 * inch, 0.8 * inch, 0.6 * inch, 0.8 * inch, 1.1 * inch]

    if not rows:
        rows = [["No attendance records found for the selected filters."] + [""] * (len(headers) - 1)]

    data_table = Table([headers] + rows, colWidths=col_widths, repeatRows=1)
    data_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0f172a")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                ("ALIGN", (4, 0), (-1, -1), "CENTER"),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#cbd5e1")),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8fafc")]),
                ("PADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    elements.append(data_table)

    doc.build(elements)
    buffer.seek(0)
    return buffer.read()


def export_report_excel(report: dict) -> bytes:
    wb = Workbook()
    ws = wb.active
    ws.title = "Attendance Summary"

    header_fill = PatternFill(start_color="4F46E5", end_color="4F46E5", fill_type="solid")
    header_font = Font(color="FFFFFF", bold=True)
    title_font = Font(size=14, bold=True, color="0F172A")

    ws.append(["Attendify - Attendance Report"])
    ws["A1"].font = title_font
    ws.append([f"Period: {report['period'].title()} ({report['start_date']} to {report['end_date']})"])
    ws.append(
        [
            "Total Records",
            report["total_records"],
            "Present",
            report["present_count"],
            "Late",
            report["late_count"],
            "Absent",
            report["absent_count"],
            "Overall %",
            f"{report['overall_percentage']}%",
        ]
    )
    ws.append([])

    if report["group_by"] == "student":
        headers = ["Roll Number", "Student Name", "Department", "Class", "Total", "Present", "Late", "Absent", "Percentage (%)"]
        ws.append(headers)
        for col_idx in range(1, len(headers) + 1):
            cell = ws.cell(row=5, column=col_idx)
            cell.fill = header_fill
            cell.font = header_font
            cell.alignment = Alignment(horizontal="center")

        for row in report["student_rows"]:
            ws.append(
                [
                    row["roll_number"],
                    row["student_name"],
                    row["department_name"] or "-",
                    row["class_name"] or "-",
                    row["total_records"],
                    row["present"],
                    row["late"],
                    row["absent"],
                    row["percentage"],
                ]
            )
    else:
        headers = ["Subject Code", "Subject Name", "Department", "Class", "Total", "Present", "Late", "Absent", "Percentage (%)"]
        ws.append(headers)
        for col_idx in range(1, len(headers) + 1):
            cell = ws.cell(row=5, column=col_idx)
            cell.fill = header_fill
            cell.font = header_font
            cell.alignment = Alignment(horizontal="center")

        for row in report["subject_rows"]:
            ws.append(
                [
                    row["subject_code"],
                    row["subject_name"],
                    row["department_name"] or "-",
                    row["class_name"] or "-",
                    row["total_records"],
                    row["present"],
                    row["late"],
                    row["absent"],
                    row["percentage"],
                ]
            )

    for column_cells in ws.columns:
        max_len = max(len(str(cell.value or "")) for cell in column_cells)
        ws.column_dimensions[column_cells[0].column_letter].width = min(max(max_len + 4, 12), 40)

    # Trend sheet
    ws_trend = wb.create_sheet("Daily Trend")
    trend_headers = ["Date", "Present", "Late", "Absent", "Total", "Percentage (%)"]
    ws_trend.append(trend_headers)
    for col_idx in range(1, len(trend_headers) + 1):
        cell = ws_trend.cell(row=1, column=col_idx)
        cell.fill = header_fill
        cell.font = header_font
    for t in report["trend"]:
        ws_trend.append([t["date"], t["present"], t["late"], t["absent"], t["total"], t["percentage"]])

    buffer = io.BytesIO()
    wb.save(buffer)
    buffer.seek(0)
    return buffer.read()
