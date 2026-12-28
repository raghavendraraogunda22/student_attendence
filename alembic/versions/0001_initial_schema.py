"""Initial schema for Attendify

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-28 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0001_initial_schema"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    user_role = sa.Enum("admin", "faculty", "student", name="user_role")
    attendance_status = sa.Enum("present", "absent", "late", name="attendance_status")
    attendance_source = sa.Enum("manual", "qr", name="attendance_source")

    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("full_name", sa.String(length=150), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column("role", user_role, nullable=False),
        sa.Column("phone", sa.String(length=30), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("email", name="uq_users_email"),
    )
    op.create_index("ix_users_id", "users", ["id"])
    op.create_index("ix_users_email", "users", ["email"], unique=True)
    op.create_index("ix_users_role", "users", ["role"])

    op.create_table(
        "departments",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("code", sa.String(length=20), nullable=False),
        sa.Column("description", sa.String(length=300), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("name", name="uq_departments_name"),
        sa.UniqueConstraint("code", name="uq_departments_code"),
    )
    op.create_index("ix_departments_id", "departments", ["id"])
    op.create_index("ix_departments_code", "departments", ["code"], unique=True)

    op.create_table(
        "classes",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("name", sa.String(length=100), nullable=False),
        sa.Column("section", sa.String(length=20), nullable=False, server_default="A"),
        sa.Column("semester", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("academic_year", sa.String(length=20), nullable=False, server_default="2026-2027"),
        sa.Column("department_id", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["department_id"], ["departments.id"], ondelete="CASCADE"),
        sa.UniqueConstraint("department_id", "name", "section", name="uq_class_dept_name_section"),
    )
    op.create_index("ix_classes_id", "classes", ["id"])
    op.create_index("ix_classes_department_id", "classes", ["department_id"])

    op.create_table(
        "subjects",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("name", sa.String(length=150), nullable=False),
        sa.Column("code", sa.String(length=30), nullable=False),
        sa.Column("credits", sa.Integer(), nullable=False, server_default="3"),
        sa.Column("semester", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("department_id", sa.Integer(), nullable=False),
        sa.Column("class_id", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["department_id"], ["departments.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["class_id"], ["classes.id"], ondelete="SET NULL"),
        sa.UniqueConstraint("code", name="uq_subjects_code"),
    )
    op.create_index("ix_subjects_id", "subjects", ["id"])
    op.create_index("ix_subjects_code", "subjects", ["code"], unique=True)
    op.create_index("ix_subjects_department_id", "subjects", ["department_id"])
    op.create_index("ix_subjects_class_id", "subjects", ["class_id"])

    op.create_table(
        "faculty_profiles",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("employee_id", sa.String(length=40), nullable=False),
        sa.Column("designation", sa.String(length=100), nullable=True),
        sa.Column("department_id", sa.Integer(), nullable=True),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["department_id"], ["departments.id"], ondelete="SET NULL"),
        sa.UniqueConstraint("user_id", name="uq_faculty_profiles_user_id"),
        sa.UniqueConstraint("employee_id", name="uq_faculty_profiles_employee_id"),
    )
    op.create_index("ix_faculty_profiles_id", "faculty_profiles", ["id"])
    op.create_index("ix_faculty_profiles_employee_id", "faculty_profiles", ["employee_id"], unique=True)
    op.create_index("ix_faculty_profiles_department_id", "faculty_profiles", ["department_id"])

    op.create_table(
        "student_profiles",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("roll_number", sa.String(length=40), nullable=False),
        sa.Column("semester", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("department_id", sa.Integer(), nullable=True),
        sa.Column("class_id", sa.Integer(), nullable=True),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["department_id"], ["departments.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["class_id"], ["classes.id"], ondelete="SET NULL"),
        sa.UniqueConstraint("user_id", name="uq_student_profiles_user_id"),
        sa.UniqueConstraint("roll_number", name="uq_student_profiles_roll_number"),
    )
    op.create_index("ix_student_profiles_id", "student_profiles", ["id"])
    op.create_index("ix_student_profiles_roll_number", "student_profiles", ["roll_number"], unique=True)
    op.create_index("ix_student_profiles_department_id", "student_profiles", ["department_id"])
    op.create_index("ix_student_profiles_class_id", "student_profiles", ["class_id"])

    op.create_table(
        "faculty_subject_assignments",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("faculty_id", sa.Integer(), nullable=False),
        sa.Column("subject_id", sa.Integer(), nullable=False),
        sa.Column("class_id", sa.Integer(), nullable=True),
        sa.Column("assigned_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["faculty_id"], ["faculty_profiles.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["subject_id"], ["subjects.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["class_id"], ["classes.id"], ondelete="SET NULL"),
        sa.UniqueConstraint("faculty_id", "subject_id", "class_id", name="uq_faculty_subject_class"),
    )
    op.create_index("ix_faculty_subject_assignments_id", "faculty_subject_assignments", ["id"])
    op.create_index("ix_faculty_subject_assignments_faculty_id", "faculty_subject_assignments", ["faculty_id"])
    op.create_index("ix_faculty_subject_assignments_subject_id", "faculty_subject_assignments", ["subject_id"])
    op.create_index("ix_faculty_subject_assignments_class_id", "faculty_subject_assignments", ["class_id"])

    op.create_table(
        "qr_sessions",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("token", sa.String(length=120), nullable=False),
        sa.Column("subject_id", sa.Integer(), nullable=False),
        sa.Column("class_id", sa.Integer(), nullable=True),
        sa.Column("faculty_id", sa.Integer(), nullable=True),
        sa.Column("session_date", sa.Date(), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["subject_id"], ["subjects.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["class_id"], ["classes.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["faculty_id"], ["faculty_profiles.id"], ondelete="SET NULL"),
        sa.UniqueConstraint("token", name="uq_qr_sessions_token"),
    )
    op.create_index("ix_qr_sessions_id", "qr_sessions", ["id"])
    op.create_index("ix_qr_sessions_token", "qr_sessions", ["token"], unique=True)
    op.create_index("ix_qr_sessions_subject_id", "qr_sessions", ["subject_id"])
    op.create_index("ix_qr_sessions_class_id", "qr_sessions", ["class_id"])
    op.create_index("ix_qr_sessions_faculty_id", "qr_sessions", ["faculty_id"])
    op.create_index("ix_qr_sessions_session_date", "qr_sessions", ["session_date"])

    op.create_table(
        "attendance_records",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("student_id", sa.Integer(), nullable=False),
        sa.Column("subject_id", sa.Integer(), nullable=False),
        sa.Column("class_id", sa.Integer(), nullable=True),
        sa.Column("marked_by_faculty_id", sa.Integer(), nullable=True),
        sa.Column("qr_session_id", sa.Integer(), nullable=True),
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("status", attendance_status, nullable=False),
        sa.Column("source", attendance_source, nullable=False, server_default="manual"),
        sa.Column("remarks", sa.String(length=255), nullable=True),
        sa.Column("marked_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["student_id"], ["student_profiles.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["subject_id"], ["subjects.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["class_id"], ["classes.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["marked_by_faculty_id"], ["faculty_profiles.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["qr_session_id"], ["qr_sessions.id"], ondelete="SET NULL"),
        sa.UniqueConstraint("student_id", "subject_id", "date", name="uq_attendance_student_subject_date"),
    )
    op.create_index("ix_attendance_records_id", "attendance_records", ["id"])
    op.create_index("ix_attendance_records_student_id", "attendance_records", ["student_id"])
    op.create_index("ix_attendance_records_subject_id", "attendance_records", ["subject_id"])
    op.create_index("ix_attendance_records_class_id", "attendance_records", ["class_id"])
    op.create_index("ix_attendance_records_date", "attendance_records", ["date"])


def downgrade() -> None:
    op.drop_table("attendance_records")
    op.drop_table("qr_sessions")
    op.drop_table("faculty_subject_assignments")
    op.drop_table("student_profiles")
    op.drop_table("faculty_profiles")
    op.drop_table("subjects")
    op.drop_table("classes")
    op.drop_table("departments")
    op.drop_table("users")
    op.execute("DROP TYPE IF EXISTS attendance_source")
    op.execute("DROP TYPE IF EXISTS attendance_status")
    op.execute("DROP TYPE IF EXISTS user_role")
