"""Seed script to populate initial Attendify data in PostgreSQL.

Run with:
    python -m app.db.seed
"""
from datetime import date, timedelta
import random

from app.core.config import settings
from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models.academics import (
    FacultyProfile,
    FacultySubjectAssignment,
    StudentProfile,
)
from app.models.attendance import AttendanceRecord, AttendanceSource, AttendanceStatus
from app.models.user import ClassRoom, Department, Subject, User, UserRole


def seed() -> None:
    db = SessionLocal()
    try:
        # 1. Admin account
        admin = db.query(User).filter(User.email == settings.DEFAULT_ADMIN_EMAIL).first()
        if not admin:
            admin = User(
                email=settings.DEFAULT_ADMIN_EMAIL,
                full_name=settings.DEFAULT_ADMIN_NAME,
                password_hash=hash_password(settings.DEFAULT_ADMIN_PASSWORD),
                role=UserRole.ADMIN,
                phone="+1-555-0100",
                is_active=True,
            )
            db.add(admin)
            db.commit()
            print(f"Created admin account: {settings.DEFAULT_ADMIN_EMAIL}")
        else:
            print("Admin account already exists, skipping base seed.")
            return

        # 2. Departments
        dept_cs = Department(
            name="Computer Science & Engineering",
            code="CSE",
            description="Department of Computer Science and Software Engineering",
        )
        dept_ec = Department(
            name="Electronics & Communication",
            code="ECE",
            description="Department of Electronics and Communication Engineering",
        )
        db.add_all([dept_cs, dept_ec])
        db.flush()

        # 3. Classes
        cls_cs_2a = ClassRoom(
            name="B.Tech CSE Year 2",
            section="A",
            semester=4,
            academic_year="2026-2027",
            department_id=dept_cs.id,
        )
        cls_cs_3a = ClassRoom(
            name="B.Tech CSE Year 3",
            section="A",
            semester=6,
            academic_year="2026-2027",
            department_id=dept_cs.id,
        )
        cls_ec_2a = ClassRoom(
            name="B.Tech ECE Year 2",
            section="A",
            semester=4,
            academic_year="2026-2027",
            department_id=dept_ec.id,
        )
        db.add_all([cls_cs_2a, cls_cs_3a, cls_ec_2a])
        db.flush()

        # 4. Subjects
        sub_dsa = Subject(
            name="Data Structures & Algorithms",
            code="CS201",
            credits=4,
            semester=4,
            department_id=dept_cs.id,
            class_id=cls_cs_2a.id,
        )
        sub_dbms = Subject(
            name="Database Management Systems",
            code="CS202",
            credits=4,
            semester=4,
            department_id=dept_cs.id,
            class_id=cls_cs_2a.id,
        )
        sub_os = Subject(
            name="Operating Systems",
            code="CS301",
            credits=4,
            semester=6,
            department_id=dept_cs.id,
            class_id=cls_cs_3a.id,
        )
        sub_signals = Subject(
            name="Signals & Systems",
            code="EC201",
            credits=3,
            semester=4,
            department_id=dept_ec.id,
            class_id=cls_ec_2a.id,
        )
        db.add_all([sub_dsa, sub_dbms, sub_os, sub_signals])
        db.flush()

        # 5. Faculty
        faculty_data = [
            ("Dr. Priya Sharma", "priya.sharma@attendify.edu", "FAC-1001", "Professor", dept_cs.id),
            ("Prof. Rahul Mehta", "rahul.mehta@attendify.edu", "FAC-1002", "Associate Professor", dept_cs.id),
            ("Dr. Anita Nair", "anita.nair@attendify.edu", "FAC-1003", "Assistant Professor", dept_ec.id),
        ]
        faculty_profiles = []
        for name, email, emp_id, desig, dept_id in faculty_data:
            u = User(
                email=email,
                full_name=name,
                password_hash=hash_password("Faculty@123"),
                role=UserRole.FACULTY,
                is_active=True,
            )
            db.add(u)
            db.flush()
            fp = FacultyProfile(
                user_id=u.id,
                employee_id=emp_id,
                designation=desig,
                department_id=dept_id,
            )
            db.add(fp)
            faculty_profiles.append(fp)
        db.flush()

        # 6. Faculty-Subject Assignments
        db.add_all(
            [
                FacultySubjectAssignment(
                    faculty_id=faculty_profiles[0].id,
                    subject_id=sub_dsa.id,
                    class_id=cls_cs_2a.id,
                ),
                FacultySubjectAssignment(
                    faculty_id=faculty_profiles[0].id,
                    subject_id=sub_dbms.id,
                    class_id=cls_cs_2a.id,
                ),
                FacultySubjectAssignment(
                    faculty_id=faculty_profiles[1].id,
                    subject_id=sub_os.id,
                    class_id=cls_cs_3a.id,
                ),
                FacultySubjectAssignment(
                    faculty_id=faculty_profiles[2].id,
                    subject_id=sub_signals.id,
                    class_id=cls_ec_2a.id,
                ),
            ]
        )
        db.flush()

        # 7. Students
        students_data = [
            ("Aarav Patel", "aarav.patel@attendify.edu", "CSE2401", 4, dept_cs.id, cls_cs_2a.id),
            ("Diya Verma", "diya.verma@attendify.edu", "CSE2402", 4, dept_cs.id, cls_cs_2a.id),
            ("Rohan Iyer", "rohan.iyer@attendify.edu", "CSE2403", 4, dept_cs.id, cls_cs_2a.id),
            ("Sneha Reddy", "sneha.reddy@attendify.edu", "CSE2404", 4, dept_cs.id, cls_cs_2a.id),
            ("Vikram Singh", "vikram.singh@attendify.edu", "CSE2405", 4, dept_cs.id, cls_cs_2a.id),
            ("Kavya Joshi", "kavya.joshi@attendify.edu", "CSE2301", 6, dept_cs.id, cls_cs_3a.id),
            ("Arjun Das", "arjun.das@attendify.edu", "ECE2401", 4, dept_ec.id, cls_ec_2a.id),
            ("Meera Rao", "meera.rao@attendify.edu", "ECE2402", 4, dept_ec.id, cls_ec_2a.id),
        ]
        student_profiles = []
        for name, email, roll, sem, dept_id, cls_id in students_data:
            u = User(
                email=email,
                full_name=name,
                password_hash=hash_password("Student@123"),
                role=UserRole.STUDENT,
                is_active=True,
            )
            db.add(u)
            db.flush()
            sp = StudentProfile(
                user_id=u.id,
                roll_number=roll,
                semester=sem,
                department_id=dept_id,
                class_id=cls_id,
            )
            db.add(sp)
            student_profiles.append(sp)
        db.flush()

        # 8. Historical attendance records (past 14 weekdays)
        rng = random.Random(42)
        today = date.today()
        dates = []
        cur = today
        while len(dates) < 12:
            if cur.weekday() < 5:
                dates.append(cur)
            cur -= timedelta(days=1)

        subject_faculty = {
            sub_dsa.id: faculty_profiles[0].id,
            sub_dbms.id: faculty_profiles[0].id,
            sub_os.id: faculty_profiles[1].id,
            sub_signals.id: faculty_profiles[2].id,
        }
        all_subjects = [sub_dsa, sub_dbms, sub_os, sub_signals]

        for d in dates:
            for sp in student_profiles:
                for subj in all_subjects:
                    if sp.class_id != subj.class_id:
                        continue
                    r = rng.random()
                    if r < 0.78:
                        status = AttendanceStatus.PRESENT
                    elif r < 0.89:
                        status = AttendanceStatus.LATE
                    else:
                        status = AttendanceStatus.ABSENT
                    db.add(
                        AttendanceRecord(
                            student_id=sp.id,
                            subject_id=subj.id,
                            class_id=sp.class_id,
                            marked_by_faculty_id=subject_faculty[subj.id],
                            date=d,
                            status=status,
                            source=AttendanceSource.MANUAL if rng.random() < 0.65 else AttendanceSource.QR,
                        )
                    )

        db.commit()
        print("Seeded Attendify database successfully.")
        print(f"  Admin   : {settings.DEFAULT_ADMIN_EMAIL} / {settings.DEFAULT_ADMIN_PASSWORD}")
        print("  Faculty : priya.sharma@attendify.edu / Faculty@123")
        print("  Student : aarav.patel@attendify.edu / Student@123")
    finally:
        db.close()


if __name__ == "__main__":
    seed()
