from datetime import datetime
from typing import Optional

from pydantic import BaseModel, EmailStr, Field

from app.models.user import UserRole


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1)


class UserSummary(BaseModel):
    id: int
    email: EmailStr
    full_name: str
    role: UserRole
    phone: Optional[str] = None
    is_active: bool
    created_at: datetime
    # Optional role-specific info
    department_id: Optional[int] = None
    department_name: Optional[str] = None
    faculty_profile_id: Optional[int] = None
    employee_id: Optional[str] = None
    designation: Optional[str] = None
    student_profile_id: Optional[int] = None
    roll_number: Optional[str] = None
    class_id: Optional[int] = None
    class_name: Optional[str] = None
    semester: Optional[int] = None

    model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserSummary


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1)
    new_password: str = Field(..., min_length=6)
