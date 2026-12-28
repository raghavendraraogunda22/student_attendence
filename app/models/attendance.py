import enum
from datetime import datetime, timezone

from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    Enum,
    ForeignKey,
    Integer,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from app.db.session import Base


class AttendanceStatus(str, enum.Enum):
    PRESENT = "present"
    ABSENT = "absent"
    LATE = "late"


class AttendanceSource(str, enum.Enum):
    MANUAL = "manual"
    QR = "qr"


class QRSession(Base):
    __tablename__ = "qr_sessions"

    id = Column(Integer, primary_key=True, index=True)
    token = Column(String(120), unique=True, nullable=False, index=True)
    subject_id = Column(
        Integer, ForeignKey("subjects.id", ondelete="CASCADE"), nullable=False, index=True
    )
    class_id = Column(
        Integer, ForeignKey("classes.id", ondelete="SET NULL"), nullable=True, index=True
    )
    faculty_id = Column(
        Integer, ForeignKey("faculty_profiles.id", ondelete="SET NULL"), nullable=True, index=True
    )
    session_date = Column(Date, nullable=False, index=True)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    subject = relationship("Subject", back_populates="qr_sessions")
    classroom = relationship("ClassRoom")
    faculty = relationship("FacultyProfile", back_populates="qr_sessions")
    attendance_records = relationship("AttendanceRecord", back_populates="qr_session")


class AttendanceRecord(Base):
    __tablename__ = "attendance_records"
    __table_args__ = (
        UniqueConstraint(
            "student_id", "subject_id", "date", name="uq_attendance_student_subject_date"
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(
        Integer, ForeignKey("student_profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    subject_id = Column(
        Integer, ForeignKey("subjects.id", ondelete="CASCADE"), nullable=False, index=True
    )
    class_id = Column(
        Integer, ForeignKey("classes.id", ondelete="SET NULL"), nullable=True, index=True
    )
    marked_by_faculty_id = Column(
        Integer, ForeignKey("faculty_profiles.id", ondelete="SET NULL"), nullable=True
    )
    qr_session_id = Column(
        Integer, ForeignKey("qr_sessions.id", ondelete="SET NULL"), nullable=True
    )
    date = Column(Date, nullable=False, index=True)
    status = Column(Enum(AttendanceStatus, name="attendance_status"), nullable=False)
    source = Column(
        Enum(AttendanceSource, name="attendance_source"),
        nullable=False,
        default=AttendanceSource.MANUAL,
    )
    remarks = Column(String(255), nullable=True)
    marked_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    student = relationship("StudentProfile", back_populates="attendance_records")
    subject = relationship("Subject", back_populates="attendance_records")
    classroom = relationship("ClassRoom")
    marked_by_faculty = relationship("FacultyProfile", back_populates="marked_records")
    qr_session = relationship("QRSession", back_populates="attendance_records")
