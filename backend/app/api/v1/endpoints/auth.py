"""
app/api/v1/endpoints/auth.py
Authentication endpoints - Login, Logout, Token Refresh
"""

from fastapi import APIRouter, HTTPException, status, Depends
from pydantic import BaseModel, EmailStr
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.core.security import verify_password, create_access_token, create_refresh_token, verify_token
from app.db.models import User, Tenant
from datetime import datetime
import logging

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/auth",
    tags=["Authentication"]
)

# ============= Request Models =============

class LoginRequest(BaseModel):
    """Login request"""
    email: EmailStr
    password: str

class RefreshTokenRequest(BaseModel):
    """Token refresh request"""
    refresh_token: str

class ChangePasswordRequest(BaseModel):
    """Change password request"""
    old_password: str
    new_password: str

class ForgotPasswordRequest(BaseModel):
    """Forgot password request"""
    email: EmailStr

class VerifyResetCodeRequest(BaseModel):
    """Verify reset code request"""
    email: EmailStr
    reset_code: str

class ResetPasswordRequest(BaseModel):
    """Reset password request"""
    email: EmailStr
    reset_code: str
    new_password: str

# ============= Response Models =============

class LoginResponse(BaseModel):
    """Login response"""
    access_token: str
    refresh_token: str
    token_type: str
    user_id: str
    email: str
    full_name: str
    role: str
    tenant_id: str
    company_name: str

# ============= LOGIN =============

@router.post(
    "/login",
    response_model=LoginResponse,
    status_code=status.HTTP_200_OK,
    summary="User login"
)
async def login(
    credentials: LoginRequest,
    db: Session = Depends(get_db)
):
    """
    Login with email and password

    Returns:
    - access_token: JWT for authenticated requests
    - refresh_token: JWT for getting new access tokens
    - user_info: Current user details
    """
    try:
        # Find user by email
        user = db.query(User).filter(
            User.email == credentials.email
        ).first()

        if not user:
            logger.warning(f"Login failed: User not found - {credentials.email}")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password"
            )

        # Verify password
        if not verify_password(credentials.password, user.password_hash):
            logger.warning(f"Login failed: Invalid password - {credentials.email}")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password"
            )

        # Check if user is active
        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="User account is inactive"
            )

        # Get tenant info
        tenant = db.query(Tenant).filter(
            Tenant.tenant_id == user.tenant_id
        ).first()

        if not tenant:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Tenant information not found"
            )

        # Create tokens
        access_token = create_access_token({
            "sub": user.user_id,
            "tenant_id": user.tenant_id,
            "email": user.email,
            "role": user.role,
            "approval_limit": float(user.approval_limit) if user.approval_limit else 0.0,
            "approval_level": user.approval_level
        })

        refresh_token = create_refresh_token({
            "sub": user.user_id,
            "tenant_id": user.tenant_id
        })

        logger.info(f"User logged in successfully: {user.email}")

        return LoginResponse(
            access_token=access_token,
            refresh_token=refresh_token,
            token_type="bearer",
            user_id=user.user_id,
            email=user.email,
            full_name=user.full_name,
            role=user.role,
            tenant_id=user.tenant_id,
            company_name=tenant.company_name
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Login error: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Login failed"
        )

# ============= REFRESH TOKEN =============

@router.post(
    "/refresh",
    response_model=dict,
    status_code=status.HTTP_200_OK,
    summary="Refresh access token"
)
async def refresh_access_token(
    request: RefreshTokenRequest,
    db: Session = Depends(get_db)
):
    """
    Get a new access token using a refresh token

    Refresh tokens are longer-lived tokens used to get new access tokens
    """
    try:
        # Verify refresh token
        payload = verify_token(request.refresh_token)

        # Check token type
        if payload.get("type") != "refresh":
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid refresh token"
            )

        user_id = payload.get("sub")
        tenant_id = payload.get("tenant_id")

        # Get user info
        user = db.query(User).filter(
            User.user_id == user_id,
            User.tenant_id == tenant_id
        ).first()

        if not user or not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User not found or inactive"
            )

        # Create new access token
        new_access_token = create_access_token({
            "sub": user.user_id,
            "tenant_id": user.tenant_id,
            "email": user.email,
            "role": user.role,
            "approval_limit": float(user.approval_limit) if user.approval_limit else 0.0,
            "approval_level": user.approval_level
        })

        logger.info(f"Token refreshed for user: {user.email}")

        return {
            "access_token": new_access_token,
            "token_type": "bearer"
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Token refresh error: {e}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token refresh failed"
        )

# ============= LOGOUT =============

@router.post(
    "/logout",
    status_code=status.HTTP_200_OK,
    summary="User logout"
)
async def logout(
    current_user: dict = Depends(lambda: {}),  # Placeholder
):
    """
    Logout (mainly for frontend cleanup)

    In practice, tokens are stateless. The frontend should:
    1. Delete the tokens from local storage
    2. Redirect to login page
    """
    return {
        "message": "Logged out successfully",
        "status": "success"
    }

# ============= CHANGE PASSWORD =============

@router.post(
    "/change-password",
    status_code=status.HTTP_200_OK,
    summary="Change user password"
)
async def change_password(
    request: ChangePasswordRequest,
    current_user: dict = Depends(lambda: {}),  # Will use actual auth
    db: Session = Depends(get_db)
):
    """
    Change user password

    User must provide current password for verification
    """
    try:
        user_id = current_user.get("sub")

        # Get user
        user = db.query(User).filter(User.user_id == user_id).first()

        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found"
            )

        # Verify old password
        if not verify_password(request.old_password, user.password_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Current password is incorrect"
            )

        # Update password
        from app.core.security import hash_password
        user.password_hash = hash_password(request.new_password)
        user.updated_at = datetime.utcnow()
        db.commit()

        logger.info(f"Password changed for user: {user.email}")

        return {
            "message": "Password changed successfully",
            "status": "success"
        }

    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        logger.error(f"Password change error: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Password change failed"
        )

# ============= FORGOT PASSWORD =============

# In-memory store for reset codes (use Redis in production)
reset_codes_store = {}

@router.post(
    "/forgot-password",
    status_code=status.HTTP_200_OK,
    summary="Request password reset"
)
async def forgot_password(
    request: ForgotPasswordRequest,
    db: Session = Depends(get_db)
):
    """
    Request a password reset by email

    Generates a 6-digit reset code and stores it
    """
    try:
        # Find user by email
        user = db.query(User).filter(User.email == request.email).first()

        if not user:
            # Return generic message for security
            return {
                "message": "If an account exists with this email, a reset code has been sent",
                "status": "success"
            }

        # Generate reset code
        import random
        reset_code = str(random.randint(100000, 999999))

        # Store reset code (in production, use Redis with TTL)
        reset_codes_store[request.email] = {
            "code": reset_code,
            "expires_at": datetime.utcnow().timestamp() + 3600  # 1 hour
        }

        logger.info(f"Password reset requested for: {request.email}")

        # In production, send email with reset code here
        # For demo, print it to console
        logger.info(f"Reset code for {request.email}: {reset_code}")

        return {
            "message": "If an account exists with this email, a reset code has been sent",
            "status": "success"
        }

    except Exception as e:
        logger.error(f"Forgot password error: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Request failed"
        )

@router.post(
    "/verify-reset-code",
    status_code=status.HTTP_200_OK,
    summary="Verify password reset code"
)
async def verify_reset_code(
    request: VerifyResetCodeRequest,
    db: Session = Depends(get_db)
):
    """
    Verify that the reset code is valid
    """
    try:
        # Check if email has a reset code
        if request.email not in reset_codes_store:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="No reset code found for this email"
            )

        stored = reset_codes_store[request.email]

        # Check if code is expired
        if datetime.utcnow().timestamp() > stored["expires_at"]:
            del reset_codes_store[request.email]
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Reset code has expired"
            )

        # Verify code
        if stored["code"] != request.reset_code:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid reset code"
            )

        logger.info(f"Reset code verified for: {request.email}")

        return {
            "message": "Reset code verified successfully",
            "status": "success"
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Verify reset code error: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Verification failed"
        )

@router.post(
    "/reset-password",
    status_code=status.HTTP_200_OK,
    summary="Reset password with code"
)
async def reset_password(
    request: ResetPasswordRequest,
    db: Session = Depends(get_db)
):
    """
    Reset password using the verified reset code
    """
    try:
        # Verify reset code first
        if request.email not in reset_codes_store:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="No reset code found for this email"
            )

        stored = reset_codes_store[request.email]

        # Check if code is expired
        if datetime.utcnow().timestamp() > stored["expires_at"]:
            del reset_codes_store[request.email]
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Reset code has expired"
            )

        # Verify code
        if stored["code"] != request.reset_code:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid reset code"
            )

        # Find user and update password
        user = db.query(User).filter(User.email == request.email).first()

        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found"
            )

        # Update password
        from app.core.security import hash_password
        user.password_hash = hash_password(request.new_password)
        user.updated_at = datetime.utcnow()
        db.commit()

        # Clean up reset code
        del reset_codes_store[request.email]

        logger.info(f"Password reset successfully for: {request.email}")

        return {
            "message": "Password reset successfully",
            "status": "success"
        }

    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        logger.error(f"Reset password error: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Password reset failed"
        )

# ============= GET CURRENT USER =============

@router.get(
    "/me",
    status_code=status.HTTP_200_OK,
    summary="Get current user"
)
async def get_current_user_info(
    current_user: dict = Depends(lambda: {}),
    db: Session = Depends(get_db)
):
    """
    Get current authenticated user information
    """
    try:
        user_id = current_user.get("sub")

        user = db.query(User).filter(User.user_id == user_id).first()

        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found"
            )

        tenant = db.query(Tenant).filter(
            Tenant.tenant_id == user.tenant_id
        ).first()

        return {
            "user_id": user.user_id,
            "email": user.email,
            "full_name": user.full_name,
            "role": user.role,
            "tenant_id": user.tenant_id,
            "company_name": tenant.company_name if tenant else None,
            "approval_limit": user.approval_limit,
            "approval_level": user.approval_level,
            "is_active": user.is_active,
            "is_verified": user.is_verified,
            "created_at": user.created_at
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Get user error: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to get user information"
        )

print("✓ Authentication endpoints loaded")
print("  - POST /auth/login - User login")
print("  - POST /auth/refresh - Refresh token")
print("  - POST /auth/logout - User logout")
print("  - POST /auth/change-password - Change password")
print("  - POST /auth/forgot-password - Request password reset")
print("  - POST /auth/verify-reset-code - Verify reset code")
print("  - POST /auth/reset-password - Reset password")
print("  - GET /auth/me - Get current user")
