from datetime import datetime, timezone

from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import relationship

from app.db.session import Base


class FacultyProfile(Base):
    __tablename__ = "faculty_profiles"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    employee_id = Column(String(40), unique=True, nullable=False, index=True)
    designation = Column(String(100), nullable=True, default="Assistant Professor")
    department_id = Column(
        Integer, ForeignKey("departments.id", ondelete="SET NULL"), nullable=True, index=True
    )

    user = relationship("User", back_populates="faculty_profile")
    department = relationship("Department", back_populates="faculty_members")
    subject_assignments = relationship(
        "FacultySubjectAssignment", back_populates="faculty", cascade="all, delete-orphan"
    )
    qr_sessions = relationship("QRSession", back_populates="faculty")
    marked_records = relationship("AttendanceRecord", back_populates="marked_by_faculty")


class StudentProfile(Base):
    __tablename__ = "student_profiles"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    roll_number = Column(String(40), unique=True, nullable=False, index=True)
    semester = Column(Integer, nullable=False, default=1)
    department_id = Column(
        Integer, ForeignKey("departments.id", ondelete="SET NULL"), nullable=True, index=True
    )
    class_id = Column(
        Integer, ForeignKey("classes.id", ondelete="SET NULL"), nullable=True, index=True
    )

    user = relationship("User", back_populates="student_profile")
    department = relationship("Department", back_populates="students")
    classroom = relationship("ClassRoom", back_populates="students")
    attendance_records = relationship(
        "AttendanceRecord", back_populates="student", cascade="all, delete-orphan"
    )


class FacultySubjectAssignment(Base):
    __tablename__ = "faculty_subject_assignments"
    __table_args__ = (
        UniqueConstraint("faculty_id", "subject_id", "class_id", name="uq_faculty_subject_class"),
    )

    id = Column(Integer, primary_key=True, index=True)
    faculty_id = Column(
        Integer, ForeignKey("faculty_profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    subject_id = Column(
        Integer, ForeignKey("subjects.id", ondelete="CASCADE"), nullable=False, index=True
    )
    class_id = Column(
        Integer, ForeignKey("classes.id", ondelete="SET NULL"), nullable=True, index=True
    )
    assigned_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    faculty = relationship("FacultyProfile", back_populates="subject_assignments")
    subject = relationship("Subject", back_populates="assignments")
    classroom = relationship("ClassRoom")
