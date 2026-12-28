from app.db.session import Base

# Import all models so Alembic autogenerate can discover them
from app.models.user import User, Department, ClassRoom, Subject  # noqa: F401
from app.models.academics import (  # noqa: F401
    FacultyProfile,
    StudentProfile,
    FacultySubjectAssignment,
)
from app.models.attendance import QRSession, AttendanceRecord  # noqa: F401
