from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.core.deps import get_current_user
from app.core.security import create_access_token, hash_password, verify_password
from app.db.session import get_db
from app.models.academics import FacultyProfile, StudentProfile
from app.models.user import User, UserRole
from app.schemas.auth import (
    ChangePasswordRequest,
    LoginRequest,
    TokenResponse,
    UserSummary,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


def build_user_summary(user: User) -> UserSummary:
    summary = {
        "id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "role": user.role,
        "phone": user.phone,
        "is_active": user.is_active,
        "created_at": user.created_at,
    }
    if user.role == UserRole.FACULTY and user.faculty_profile:
        fp = user.faculty_profile
        summary.update(
            {
                "faculty_profile_id": fp.id,
                "employee_id": fp.employee_id,
                "designation": fp.designation,
                "department_id": fp.department_id,
                "department_name": fp.department.name if fp.department else None,
            }
        )
    elif user.role == UserRole.STUDENT and user.student_profile:
        sp = user.student_profile
        summary.update(
            {
                "student_profile_id": sp.id,
                "roll_number": sp.roll_number,
                "semester": sp.semester,
                "department_id": sp.department_id,
                "department_name": sp.department.name if sp.department else None,
                "class_id": sp.class_id,
                "class_name": (
                    f"{sp.classroom.name} - {sp.classroom.section}"
                    if sp.classroom
                    else None
                ),
            }
        )
    return UserSummary(**summary)


@router.post("/login", response_model=TokenResponse, summary="Sign in with email & password")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = (
        db.query(User)
        .options(
            joinedload(User.faculty_profile).joinedload(FacultyProfile.department),
            joinedload(User.student_profile).joinedload(StudentProfile.department),
            joinedload(User.student_profile).joinedload(StudentProfile.classroom),
        )
        .filter(User.email == payload.email.lower().strip())
        .first()
    )
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account has been deactivated. Contact the administrator.",
        )

    token = create_access_token(subject=user.id, role=user.role.value)
    return TokenResponse(access_token=token, user=build_user_summary(user))


@router.get("/me", response_model=UserSummary, summary="Get current authenticated user")
def get_me(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    user = (
        db.query(User)
        .options(
            joinedload(User.faculty_profile).joinedload(FacultyProfile.department),
            joinedload(User.student_profile).joinedload(StudentProfile.department),
            joinedload(User.student_profile).joinedload(StudentProfile.classroom),
        )
        .filter(User.id == current_user.id)
        .first()
    )
    return build_user_summary(user)


@router.post("/change-password", summary="Change current user's password")
def change_password(
    payload: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect",
        )
    current_user.password_hash = hash_password(payload.new_password)
    db.commit()
    return {"message": "Password updated successfully"}
