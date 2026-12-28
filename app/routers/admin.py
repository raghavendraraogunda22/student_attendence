from datetime import date, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.core.deps import require_roles
from app.core.security import hash_password
from app.db.session import get_db
from app.models.academics import (
    FacultyProfile,
    FacultySubjectAssignment,
    StudentProfile,
)
from app.models.attendance import AttendanceRecord, AttendanceStatus
from app.models.user import ClassRoom, Department, Subject, User, UserRole
from app.schemas.admin import (
    AssignmentCreate,
    AssignmentOut,
    ClassRoomCreate,
    ClassRoomOut,
    ClassRoomUpdate,
    DepartmentCreate,
    DepartmentOut,
    DepartmentUpdate,
    FacultyCreate,
    FacultyOut,
    FacultyUpdate,
    StudentCreate,
    StudentOut,
    StudentUpdate,
    SubjectCreate,
    SubjectOut,
    SubjectUpdate,
)
from app.services.attendance_service import (
    calculate_percentage,
    get_student_overall_stats,
    serialize_attendance_record,
)

router = APIRouter(
    prefix="/api/admin",
    tags=["Admin"],
    dependencies=[Depends(require_roles(UserRole.ADMIN))],
)


# -------------------- DASHBOARD STATS --------------------
@router.get("/dashboard", summary="Admin dashboard overview statistics")
def get_admin_dashboard(db: Session = Depends(get_db)):
    total_students = db.query(func.count(StudentProfile.id)).scalar() or 0
    total_faculty = db.query(func.count(FacultyProfile.id)).scalar() or 0
    total_departments = db.query(func.count(Department.id)).scalar() or 0
    total_classes = db.query(func.count(ClassRoom.id)).scalar() or 0
    total_subjects = db.query(func.count(Subject.id)).scalar() or 0

    all_records = db.query(AttendanceRecord).all()
    total_records = len(all_records)
    present_count = sum(1 for r in all_records if r.status == AttendanceStatus.PRESENT)
    late_count = sum(1 for r in all_records if r.status == AttendanceStatus.LATE)
    absent_count = sum(1 for r in all_records if r.status == AttendanceStatus.ABSENT)
    overall_percentage = calculate_percentage(present_count, late_count, total_records)

    today = date.today()
    today_records = [r for r in all_records if r.date == today]
    today_present = sum(1 for r in today_records if r.status == AttendanceStatus.PRESENT)
    today_late = sum(1 for r in today_records if r.status == AttendanceStatus.LATE)
    today_absent = sum(1 for r in today_records if r.status == AttendanceStatus.ABSENT)

    # Last 10 days trend
    start_date = today - timedelta(days=13)
    trend_map: dict[str, dict[str, int]] = {}
    for r in all_records:
        if r.date >= start_date:
            key = r.date.isoformat()
            if key not in trend_map:
                trend_map[key] = {"present": 0, "late": 0, "absent": 0, "total": 0}
            trend_map[key]["total"] += 1
            trend_map[key][r.status.value] += 1

    trend = [
        {
            "date": k,
            **v,
            "percentage": calculate_percentage(v["present"], v["late"], v["total"]),
        }
        for k, v in sorted(trend_map.items())
    ]

    # Department breakdown
    departments = db.query(Department).order_by(Department.name.asc()).all()
    department_stats = []
    for dept in departments:
        dept_subject_ids = [s.id for s in dept.subjects]
        dept_recs = [r for r in all_records if r.subject_id in dept_subject_ids]
        dp = sum(1 for r in dept_recs if r.status == AttendanceStatus.PRESENT)
        dl = sum(1 for r in dept_recs if r.status == AttendanceStatus.LATE)
        dt = len(dept_recs)
        department_stats.append(
            {
                "id": dept.id,
                "name": dept.name,
                "code": dept.code,
                "students": len(dept.students),
                "faculty": len(dept.faculty_members),
                "subjects": len(dept.subjects),
                "attendance_percentage": calculate_percentage(dp, dl, dt),
            }
        )

    recent_records = (
        db.query(AttendanceRecord)
        .options(
            joinedload(AttendanceRecord.student).joinedload(StudentProfile.user),
            joinedload(AttendanceRecord.subject),
            joinedload(AttendanceRecord.classroom),
            joinedload(AttendanceRecord.marked_by_faculty).joinedload(FacultyProfile.user),
        )
        .order_by(AttendanceRecord.marked_at.desc())
        .limit(10)
        .all()
    )

    return {
        "counts": {
            "students": total_students,
            "faculty": total_faculty,
            "departments": total_departments,
            "classes": total_classes,
            "subjects": total_subjects,
        },
        "attendance": {
            "total_records": total_records,
            "present": present_count,
            "late": late_count,
            "absent": absent_count,
            "overall_percentage": overall_percentage,
            "today_total": len(today_records),
            "today_present": today_present,
            "today_late": today_late,
            "today_absent": today_absent,
        },
        "trend": trend,
        "department_stats": department_stats,
        "recent_attendance": [serialize_attendance_record(r) for r in recent_records],
    }


# -------------------- DEPARTMENTS --------------------
@router.get("/departments", response_model=list[DepartmentOut], summary="List all departments")
def list_departments(db: Session = Depends(get_db)):
    depts = db.query(Department).order_by(Department.name.asc()).all()
    return [
        DepartmentOut(
            id=d.id,
            name=d.name,
            code=d.code,
            description=d.description,
            created_at=d.created_at,
            class_count=len(d.classes),
            subject_count=len(d.subjects),
            faculty_count=len(d.faculty_members),
            student_count=len(d.students),
        )
        for d in depts
    ]


@router.post("/departments", response_model=DepartmentOut, status_code=status.HTTP_201_CREATED)
def create_department(payload: DepartmentCreate, db: Session = Depends(get_db)):
    code = payload.code.strip().upper()
    name = payload.name.strip()
    if db.query(Department).filter((Department.code == code) | (Department.name == name)).first():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A department with this name or code already exists",
        )
    dept = Department(name=name, code=code, description=payload.description)
    db.add(dept)
    db.commit()
    db.refresh(dept)
    return DepartmentOut(
        id=dept.id,
        name=dept.name,
        code=dept.code,
        description=dept.description,
        created_at=dept.created_at,
    )


@router.put("/departments/{dept_id}", response_model=DepartmentOut)
def update_department(dept_id: int, payload: DepartmentUpdate, db: Session = Depends(get_db)):
    dept = db.query(Department).filter(Department.id == dept_id).first()
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found")
    if payload.name is not None:
        dept.name = payload.name.strip()
    if payload.code is not None:
        dept.code = payload.code.strip().upper()
    if payload.description is not None:
        dept.description = payload.description
    db.commit()
    db.refresh(dept)
    return DepartmentOut(
        id=dept.id,
        name=dept.name,
        code=dept.code,
        description=dept.description,
        created_at=dept.created_at,
        class_count=len(dept.classes),
        subject_count=len(dept.subjects),
        faculty_count=len(dept.faculty_members),
        student_count=len(dept.students),
    )


@router.delete("/departments/{dept_id}", status_code=status.HTTP_200_OK)
def delete_department(dept_id: int, db: Session = Depends(get_db)):
    dept = db.query(Department).filter(Department.id == dept_id).first()
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found")
    db.delete(dept)
    db.commit()
    return {"message": "Department deleted successfully"}


# -------------------- CLASSES --------------------
@router.get("/classes", response_model=list[ClassRoomOut], summary="List all classes")
def list_classes(
    department_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
):
    q = db.query(ClassRoom).options(joinedload(ClassRoom.department))
    if department_id:
        q = q.filter(ClassRoom.department_id == department_id)
    classes = q.order_by(ClassRoom.name.asc(), ClassRoom.section.asc()).all()
    return [
        ClassRoomOut(
            id=c.id,
            name=c.name,
            section=c.section,
            semester=c.semester,
            academic_year=c.academic_year,
            department_id=c.department_id,
            department_name=c.department.name if c.department else None,
            student_count=len(c.students),
            subject_count=len(c.subjects),
            created_at=c.created_at,
        )
        for c in classes
    ]


@router.post("/classes", response_model=ClassRoomOut, status_code=status.HTTP_201_CREATED)
def create_class(payload: ClassRoomCreate, db: Session = Depends(get_db)):
    dept = db.query(Department).filter(Department.id == payload.department_id).first()
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found")
    exists = (
        db.query(ClassRoom)
        .filter(
            ClassRoom.department_id == payload.department_id,
            ClassRoom.name == payload.name.strip(),
            ClassRoom.section == payload.section.strip().upper(),
        )
        .first()
    )
    if exists:
        raise HTTPException(status_code=400, detail="This class & section already exists in the department")
    cls = ClassRoom(
        name=payload.name.strip(),
        section=payload.section.strip().upper(),
        semester=payload.semester,
        academic_year=payload.academic_year.strip(),
        department_id=payload.department_id,
    )
    db.add(cls)
    db.commit()
    db.refresh(cls)
    return ClassRoomOut(
        id=cls.id,
        name=cls.name,
        section=cls.section,
        semester=cls.semester,
        academic_year=cls.academic_year,
        department_id=cls.department_id,
        department_name=dept.name,
        student_count=0,
        subject_count=0,
        created_at=cls.created_at,
    )


@router.put("/classes/{class_id}", response_model=ClassRoomOut)
def update_class(class_id: int, payload: ClassRoomUpdate, db: Session = Depends(get_db)):
    cls = db.query(ClassRoom).filter(ClassRoom.id == class_id).first()
    if not cls:
        raise HTTPException(status_code=404, detail="Class not found")
    if payload.name is not None:
        cls.name = payload.name.strip()
    if payload.section is not None:
        cls.section = payload.section.strip().upper()
    if payload.semester is not None:
        cls.semester = payload.semester
    if payload.academic_year is not None:
        cls.academic_year = payload.academic_year.strip()
    if payload.department_id is not None:
        dept = db.query(Department).filter(Department.id == payload.department_id).first()
        if not dept:
            raise HTTPException(status_code=404, detail="Department not found")
        cls.department_id = payload.department_id
    db.commit()
    db.refresh(cls)
    return ClassRoomOut(
        id=cls.id,
        name=cls.name,
        section=cls.section,
        semester=cls.semester,
        academic_year=cls.academic_year,
        department_id=cls.department_id,
        department_name=cls.department.name if cls.department else None,
        student_count=len(cls.students),
        subject_count=len(cls.subjects),
        created_at=cls.created_at,
    )


@router.delete("/classes/{class_id}")
def delete_class(class_id: int, db: Session = Depends(get_db)):
    cls = db.query(ClassRoom).filter(ClassRoom.id == class_id).first()
    if not cls:
        raise HTTPException(status_code=404, detail="Class not found")
    db.delete(cls)
    db.commit()
    return {"message": "Class deleted successfully"}


# -------------------- SUBJECTS --------------------
@router.get("/subjects", response_model=list[SubjectOut], summary="List all subjects")
def list_subjects(
    department_id: Optional[int] = Query(None),
    class_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
):
    q = db.query(Subject).options(
        joinedload(Subject.department),
        joinedload(Subject.classroom),
        joinedload(Subject.assignments).joinedload(FacultySubjectAssignment.faculty).joinedload(FacultyProfile.user),
    )
    if department_id:
        q = q.filter(Subject.department_id == department_id)
    if class_id:
        q = q.filter(Subject.class_id == class_id)
    subjects = q.order_by(Subject.code.asc()).all()
    return [
        SubjectOut(
            id=s.id,
            name=s.name,
            code=s.code,
            credits=s.credits,
            semester=s.semester,
            department_id=s.department_id,
            class_id=s.class_id,
            department_name=s.department.name if s.department else None,
            class_name=f"{s.classroom.name} - {s.classroom.section}" if s.classroom else None,
            assigned_faculty=[
                a.faculty.user.full_name
                for a in s.assignments
                if a.faculty and a.faculty.user
            ],
            created_at=s.created_at,
        )
        for s in subjects
    ]


@router.post("/subjects", response_model=SubjectOut, status_code=status.HTTP_201_CREATED)
def create_subject(payload: SubjectCreate, db: Session = Depends(get_db)):
    code = payload.code.strip().upper()
    if db.query(Subject).filter(Subject.code == code).first():
        raise HTTPException(status_code=400, detail="Subject code already exists")
    dept = db.query(Department).filter(Department.id == payload.department_id).first()
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found")
    subj = Subject(
        name=payload.name.strip(),
        code=code,
        credits=payload.credits,
        semester=payload.semester,
        department_id=payload.department_id,
        class_id=payload.class_id,
    )
    db.add(subj)
    db.commit()
    db.refresh(subj)
    return SubjectOut(
        id=subj.id,
        name=subj.name,
        code=subj.code,
        credits=subj.credits,
        semester=subj.semester,
        department_id=subj.department_id,
        class_id=subj.class_id,
        department_name=dept.name,
        class_name=f"{subj.classroom.name} - {subj.classroom.section}" if subj.classroom else None,
        assigned_faculty=[],
        created_at=subj.created_at,
    )


@router.put("/subjects/{subject_id}", response_model=SubjectOut)
def update_subject(subject_id: int, payload: SubjectUpdate, db: Session = Depends(get_db)):
    subj = db.query(Subject).filter(Subject.id == subject_id).first()
    if not subj:
        raise HTTPException(status_code=404, detail="Subject not found")
    if payload.name is not None:
        subj.name = payload.name.strip()
    if payload.code is not None:
        subj.code = payload.code.strip().upper()
    if payload.credits is not None:
        subj.credits = payload.credits
    if payload.semester is not None:
        subj.semester = payload.semester
    if payload.department_id is not None:
        subj.department_id = payload.department_id
    if payload.class_id is not None:
        subj.class_id = payload.class_id if payload.class_id != 0 else None
    db.commit()
    db.refresh(subj)
    return SubjectOut(
        id=subj.id,
        name=subj.name,
        code=subj.code,
        credits=subj.credits,
        semester=subj.semester,
        department_id=subj.department_id,
        class_id=subj.class_id,
        department_name=subj.department.name if subj.department else None,
        class_name=f"{subj.classroom.name} - {subj.classroom.section}" if subj.classroom else None,
        assigned_faculty=[
            a.faculty.user.full_name for a in subj.assignments if a.faculty and a.faculty.user
        ],
        created_at=subj.created_at,
    )


@router.delete("/subjects/{subject_id}")
def delete_subject(subject_id: int, db: Session = Depends(get_db)):
    subj = db.query(Subject).filter(Subject.id == subject_id).first()
    if not subj:
        raise HTTPException(status_code=404, detail="Subject not found")
    db.delete(subj)
    db.commit()
    return {"message": "Subject deleted successfully"}


# -------------------- FACULTY --------------------
def _serialize_faculty(fp: FacultyProfile) -> FacultyOut:
    return FacultyOut(
        id=fp.id,
        user_id=fp.user_id,
        full_name=fp.user.full_name,
        email=fp.user.email,
        phone=fp.user.phone,
        employee_id=fp.employee_id,
        designation=fp.designation,
        department_id=fp.department_id,
        department_name=fp.department.name if fp.department else None,
        is_active=fp.user.is_active,
        assigned_subjects_count=len(fp.subject_assignments),
        created_at=fp.user.created_at,
    )


@router.get("/faculty", response_model=list[FacultyOut], summary="List all faculty members")
def list_faculty(
    department_id: Optional[int] = Query(None),
    search: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    q = (
        db.query(FacultyProfile)
        .join(User, FacultyProfile.user_id == User.id)
        .options(
            joinedload(FacultyProfile.user),
            joinedload(FacultyProfile.department),
            joinedload(FacultyProfile.subject_assignments),
        )
    )
    if department_id:
        q = q.filter(FacultyProfile.department_id == department_id)
    if search:
        like = f"%{search.strip()}%"
        q = q.filter(
            (User.full_name.ilike(like))
            | (User.email.ilike(like))
            | (FacultyProfile.employee_id.ilike(like))
        )
    return [_serialize_faculty(fp) for fp in q.order_by(User.full_name.asc()).all()]


@router.post("/faculty", response_model=FacultyOut, status_code=status.HTTP_201_CREATED)
def create_faculty(payload: FacultyCreate, db: Session = Depends(get_db)):
    email = payload.email.lower().strip()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=400, detail="A user with this email already exists")
    emp_id = payload.employee_id.strip().upper()
    if db.query(FacultyProfile).filter(FacultyProfile.employee_id == emp_id).first():
        raise HTTPException(status_code=400, detail="Employee ID already exists")

    user = User(
        email=email,
        full_name=payload.full_name.strip(),
        password_hash=hash_password(payload.password),
        role=UserRole.FACULTY,
        phone=payload.phone,
        is_active=True,
    )
    db.add(user)
    db.flush()

    fp = FacultyProfile(
        user_id=user.id,
        employee_id=emp_id,
        designation=payload.designation,
        department_id=payload.department_id,
    )
    db.add(fp)
    db.commit()
    db.refresh(fp)
    return _serialize_faculty(fp)


@router.put("/faculty/{faculty_id}", response_model=FacultyOut)
def update_faculty(faculty_id: int, payload: FacultyUpdate, db: Session = Depends(get_db)):
    fp = (
        db.query(FacultyProfile)
        .options(joinedload(FacultyProfile.user), joinedload(FacultyProfile.department))
        .filter(FacultyProfile.id == faculty_id)
        .first()
    )
    if not fp:
        raise HTTPException(status_code=404, detail="Faculty member not found")
    user = fp.user
    if payload.full_name is not None:
        user.full_name = payload.full_name.strip()
    if payload.email is not None:
        new_email = payload.email.lower().strip()
        if new_email != user.email and db.query(User).filter(User.email == new_email).first():
            raise HTTPException(status_code=400, detail="Email is already in use")
        user.email = new_email
    if payload.password:
        user.password_hash = hash_password(payload.password)
    if payload.phone is not None:
        user.phone = payload.phone
    if payload.is_active is not None:
        user.is_active = payload.is_active
    if payload.employee_id is not None:
        fp.employee_id = payload.employee_id.strip().upper()
    if payload.designation is not None:
        fp.designation = payload.designation
    if payload.department_id is not None:
        fp.department_id = payload.department_id if payload.department_id != 0 else None
    db.commit()
    db.refresh(fp)
    return _serialize_faculty(fp)


@router.delete("/faculty/{faculty_id}")
def delete_faculty(faculty_id: int, db: Session = Depends(get_db)):
    fp = db.query(FacultyProfile).filter(FacultyProfile.id == faculty_id).first()
    if not fp:
        raise HTTPException(status_code=404, detail="Faculty member not found")
    user = db.query(User).filter(User.id == fp.user_id).first()
    if user:
        db.delete(user)
    else:
        db.delete(fp)
    db.commit()
    return {"message": "Faculty member deleted successfully"}


# -------------------- STUDENTS --------------------
def _serialize_student(db: Session, sp: StudentProfile) -> StudentOut:
    stats = get_student_overall_stats(db, sp.id)
    return StudentOut(
        id=sp.id,
        user_id=sp.user_id,
        full_name=sp.user.full_name,
        email=sp.user.email,
        phone=sp.user.phone,
        roll_number=sp.roll_number,
        semester=sp.semester,
        department_id=sp.department_id,
        department_name=sp.department.name if sp.department else None,
        class_id=sp.class_id,
        class_name=f"{sp.classroom.name} - {sp.classroom.section}" if sp.classroom else None,
        is_active=sp.user.is_active,
        attendance_percentage=stats["percentage"],
        created_at=sp.user.created_at,
    )


@router.get("/students", response_model=list[StudentOut], summary="List all students")
def list_students(
    department_id: Optional[int] = Query(None),
    class_id: Optional[int] = Query(None),
    search: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    q = (
        db.query(StudentProfile)
        .join(User, StudentProfile.user_id == User.id)
        .options(
            joinedload(StudentProfile.user),
            joinedload(StudentProfile.department),
            joinedload(StudentProfile.classroom),
        )
    )
    if department_id:
        q = q.filter(StudentProfile.department_id == department_id)
    if class_id:
        q = q.filter(StudentProfile.class_id == class_id)
    if search:
        like = f"%{search.strip()}%"
        q = q.filter(
            (User.full_name.ilike(like))
            | (User.email.ilike(like))
            | (StudentProfile.roll_number.ilike(like))
        )
    return [_serialize_student(db, sp) for sp in q.order_by(StudentProfile.roll_number.asc()).all()]


@router.post("/students", response_model=StudentOut, status_code=status.HTTP_201_CREATED)
def create_student(payload: StudentCreate, db: Session = Depends(get_db)):
    email = payload.email.lower().strip()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=400, detail="A user with this email already exists")
    roll = payload.roll_number.strip().upper()
    if db.query(StudentProfile).filter(StudentProfile.roll_number == roll).first():
        raise HTTPException(status_code=400, detail="Roll number already exists")

    user = User(
        email=email,
        full_name=payload.full_name.strip(),
        password_hash=hash_password(payload.password),
        role=UserRole.STUDENT,
        phone=payload.phone,
        is_active=True,
    )
    db.add(user)
    db.flush()

    sp = StudentProfile(
        user_id=user.id,
        roll_number=roll,
        semester=payload.semester,
        department_id=payload.department_id,
        class_id=payload.class_id,
    )
    db.add(sp)
    db.commit()
    db.refresh(sp)
    return _serialize_student(db, sp)


@router.put("/students/{student_id}", response_model=StudentOut)
def update_student(student_id: int, payload: StudentUpdate, db: Session = Depends(get_db)):
    sp = (
        db.query(StudentProfile)
        .options(
            joinedload(StudentProfile.user),
            joinedload(StudentProfile.department),
            joinedload(StudentProfile.classroom),
        )
        .filter(StudentProfile.id == student_id)
        .first()
    )
    if not sp:
        raise HTTPException(status_code=404, detail="Student not found")
    user = sp.user
    if payload.full_name is not None:
        user.full_name = payload.full_name.strip()
    if payload.email is not None:
        new_email = payload.email.lower().strip()
        if new_email != user.email and db.query(User).filter(User.email == new_email).first():
            raise HTTPException(status_code=400, detail="Email is already in use")
        user.email = new_email
    if payload.password:
        user.password_hash = hash_password(payload.password)
    if payload.phone is not None:
        user.phone = payload.phone
    if payload.is_active is not None:
        user.is_active = payload.is_active
    if payload.roll_number is not None:
        sp.roll_number = payload.roll_number.strip().upper()
    if payload.semester is not None:
        sp.semester = payload.semester
    if payload.department_id is not None:
        sp.department_id = payload.department_id if payload.department_id != 0 else None
    if payload.class_id is not None:
        sp.class_id = payload.class_id if payload.class_id != 0 else None
    db.commit()
    db.refresh(sp)
    return _serialize_student(db, sp)


@router.delete("/students/{student_id}")
def delete_student(student_id: int, db: Session = Depends(get_db)):
    sp = db.query(StudentProfile).filter(StudentProfile.id == student_id).first()
    if not sp:
        raise HTTPException(status_code=404, detail="Student not found")
    user = db.query(User).filter(User.id == sp.user_id).first()
    if user:
        db.delete(user)
    else:
        db.delete(sp)
    db.commit()
    return {"message": "Student deleted successfully"}


# -------------------- FACULTY-SUBJECT ASSIGNMENTS --------------------
@router.get("/assignments", response_model=list[AssignmentOut], summary="List subject assignments")
def list_assignments(db: Session = Depends(get_db)):
    items = (
        db.query(FacultySubjectAssignment)
        .options(
            joinedload(FacultySubjectAssignment.faculty).joinedload(FacultyProfile.user),
            joinedload(FacultySubjectAssignment.subject).joinedload(Subject.department),
            joinedload(FacultySubjectAssignment.classroom),
        )
        .order_by(FacultySubjectAssignment.assigned_at.desc())
        .all()
    )
    return [
        AssignmentOut(
            id=a.id,
            faculty_id=a.faculty_id,
            faculty_name=a.faculty.user.full_name,
            faculty_employee_id=a.faculty.employee_id,
            subject_id=a.subject_id,
            subject_name=a.subject.name,
            subject_code=a.subject.code,
            class_id=a.class_id,
            class_name=f"{a.classroom.name} - {a.classroom.section}" if a.classroom else None,
            department_name=a.subject.department.name if a.subject.department else None,
            assigned_at=a.assigned_at,
        )
        for a in items
    ]


@router.post("/assignments", response_model=AssignmentOut, status_code=status.HTTP_201_CREATED)
def create_assignment(payload: AssignmentCreate, db: Session = Depends(get_db)):
    fp = db.query(FacultyProfile).options(joinedload(FacultyProfile.user)).filter(FacultyProfile.id == payload.faculty_id).first()
    if not fp:
        raise HTTPException(status_code=404, detail="Faculty member not found")
    subj = db.query(Subject).options(joinedload(Subject.department)).filter(Subject.id == payload.subject_id).first()
    if not subj:
        raise HTTPException(status_code=404, detail="Subject not found")

    class_id = payload.class_id or subj.class_id
    exists = (
        db.query(FacultySubjectAssignment)
        .filter(
            FacultySubjectAssignment.faculty_id == payload.faculty_id,
            FacultySubjectAssignment.subject_id == payload.subject_id,
            FacultySubjectAssignment.class_id == class_id,
        )
        .first()
    )
    if exists:
        raise HTTPException(status_code=400, detail="This faculty member is already assigned to this subject & class")

    assignment = FacultySubjectAssignment(
        faculty_id=payload.faculty_id,
        subject_id=payload.subject_id,
        class_id=class_id,
    )
    db.add(assignment)
    db.commit()
    db.refresh(assignment)
    classroom = db.query(ClassRoom).filter(ClassRoom.id == class_id).first() if class_id else None
    return AssignmentOut(
        id=assignment.id,
        faculty_id=fp.id,
        faculty_name=fp.user.full_name,
        faculty_employee_id=fp.employee_id,
        subject_id=subj.id,
        subject_name=subj.name,
        subject_code=subj.code,
        class_id=class_id,
        class_name=f"{classroom.name} - {classroom.section}" if classroom else None,
        department_name=subj.department.name if subj.department else None,
        assigned_at=assignment.assigned_at,
    )


@router.delete("/assignments/{assignment_id}")
def delete_assignment(assignment_id: int, db: Session = Depends(get_db)):
    a = db.query(FacultySubjectAssignment).filter(FacultySubjectAssignment.id == assignment_id).first()
    if not a:
        raise HTTPException(status_code=404, detail="Assignment not found")
    db.delete(a)
    db.commit()
    return {"message": "Assignment removed successfully"}
