from datetime import datetime
from typing import Optional

from pydantic import BaseModel, EmailStr, Field


# ---------- Department ----------
class DepartmentBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    code: str = Field(..., min_length=2, max_length=20)
    description: Optional[str] = Field(None, max_length=300)


class DepartmentCreate(DepartmentBase):
    pass


class DepartmentUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=120)
    code: Optional[str] = Field(None, min_length=2, max_length=20)
    description: Optional[str] = Field(None, max_length=300)


class DepartmentOut(DepartmentBase):
    id: int
    created_at: datetime
    class_count: int = 0
    subject_count: int = 0
    faculty_count: int = 0
    student_count: int = 0

    model_config = {"from_attributes": True}


# ---------- ClassRoom ----------
class ClassRoomBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    section: str = Field("A", min_length=1, max_length=20)
    semester: int = Field(1, ge=1, le=12)
    academic_year: str = Field("2026-2027", min_length=4, max_length=20)
    department_id: int


class ClassRoomCreate(ClassRoomBase):
    pass


class ClassRoomUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=100)
    section: Optional[str] = Field(None, min_length=1, max_length=20)
    semester: Optional[int] = Field(None, ge=1, le=12)
    academic_year: Optional[str] = Field(None, min_length=4, max_length=20)
    department_id: Optional[int] = None


class ClassRoomOut(ClassRoomBase):
    id: int
    department_name: Optional[str] = None
    student_count: int = 0
    subject_count: int = 0
    created_at: datetime

    model_config = {"from_attributes": True}


# ---------- Subject ----------
class SubjectBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=150)
    code: str = Field(..., min_length=2, max_length=30)
    credits: int = Field(3, ge=1, le=10)
    semester: int = Field(1, ge=1, le=12)
    department_id: int
    class_id: Optional[int] = None


class SubjectCreate(SubjectBase):
    pass


class SubjectUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=150)
    code: Optional[str] = Field(None, min_length=2, max_length=30)
    credits: Optional[int] = Field(None, ge=1, le=10)
    semester: Optional[int] = Field(None, ge=1, le=12)
    department_id: Optional[int] = None
    class_id: Optional[int] = None


class SubjectOut(SubjectBase):
    id: int
    department_name: Optional[str] = None
    class_name: Optional[str] = None
    assigned_faculty: list[str] = []
    created_at: datetime

    model_config = {"from_attributes": True}


# ---------- Faculty ----------
class FacultyCreate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=150)
    email: EmailStr
    password: str = Field(..., min_length=6)
    phone: Optional[str] = Field(None, max_length=30)
    employee_id: str = Field(..., min_length=2, max_length=40)
    designation: Optional[str] = Field("Assistant Professor", max_length=100)
    department_id: Optional[int] = None


class FacultyUpdate(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=150)
    email: Optional[EmailStr] = None
    password: Optional[str] = Field(None, min_length=6)
    phone: Optional[str] = Field(None, max_length=30)
    employee_id: Optional[str] = Field(None, min_length=2, max_length=40)
    designation: Optional[str] = Field(None, max_length=100)
    department_id: Optional[int] = None
    is_active: Optional[bool] = None


class FacultyOut(BaseModel):
    id: int  # faculty_profile id
    user_id: int
    full_name: str
    email: EmailStr
    phone: Optional[str] = None
    employee_id: str
    designation: Optional[str] = None
    department_id: Optional[int] = None
    department_name: Optional[str] = None
    is_active: bool
    assigned_subjects_count: int = 0
    created_at: datetime


# ---------- Student ----------
class StudentCreate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=150)
    email: EmailStr
    password: str = Field(..., min_length=6)
    phone: Optional[str] = Field(None, max_length=30)
    roll_number: str = Field(..., min_length=2, max_length=40)
    semester: int = Field(1, ge=1, le=12)
    department_id: Optional[int] = None
    class_id: Optional[int] = None


class StudentUpdate(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=150)
    email: Optional[EmailStr] = None
    password: Optional[str] = Field(None, min_length=6)
    phone: Optional[str] = Field(None, max_length=30)
    roll_number: Optional[str] = Field(None, min_length=2, max_length=40)
    semester: Optional[int] = Field(None, ge=1, le=12)
    department_id: Optional[int] = None
    class_id: Optional[int] = None
    is_active: Optional[bool] = None


class StudentOut(BaseModel):
    id: int  # student_profile id
    user_id: int
    full_name: str
    email: EmailStr
    phone: Optional[str] = None
    roll_number: str
    semester: int
    department_id: Optional[int] = None
    department_name: Optional[str] = None
    class_id: Optional[int] = None
    class_name: Optional[str] = None
    is_active: bool
    attendance_percentage: float = 0.0
    created_at: datetime


# ---------- Assignment ----------
class AssignmentCreate(BaseModel):
    faculty_id: int
    subject_id: int
    class_id: Optional[int] = None


class AssignmentOut(BaseModel):
    id: int
    faculty_id: int
    faculty_name: str
    faculty_employee_id: str
    subject_id: int
    subject_name: str
    subject_code: str
    class_id: Optional[int] = None
    class_name: Optional[str] = None
    department_name: Optional[str] = None
    assigned_at: datetime
