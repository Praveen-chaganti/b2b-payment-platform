"""
app/api/v1/endpoints/mfa.py
HTTP endpoints for MFA (Multi-Factor Authentication) management
"""

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session
from datetime import datetime
import logging
import secrets
import base64
from io import BytesIO

from app.db.database import get_db
from app.core.security import get_current_user
from app.db.models import User

logger = logging.getLogger(__name__)

# ============= Request Models =============

class MFAVerifyRequest(BaseModel):
    code: str
    secret: str = None

class MFADisableRequest(BaseModel):
    password: str = None

# ============= Router =============

router = APIRouter(
    prefix="/mfa",
    tags=["MFA"]
)

# ============= GET MFA STATUS =============

@router.get(
    "/status",
    summary="Get MFA status"
)
async def get_mfa_status(
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """
    Get current user's MFA status

    **Returns:**
    - enabled: Whether MFA is enabled for this user
    """

    user_id = current_user["user_id"]

    try:
        user = db.query(User).filter(User.user_id == user_id).first()

        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found"
            )

        return {
            "enabled": user.is_mfa_enabled or False,
            "user_id": user_id
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error retrieving MFA status: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error retrieving MFA status"
        )

# ============= SETUP MFA =============

@router.post(
    "/setup",
    summary="Setup MFA"
)
async def setup_mfa(
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """
    Initialize MFA setup for current user

    **Returns:**
    - secret: Secret key for authenticator app
    - qr_code_url: URL to QR code image
    - recovery_codes: List of recovery codes
    """

    user_id = current_user["user_id"]

    try:
        user = db.query(User).filter(User.user_id == user_id).first()

        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found"
            )

        # Generate secret (simulated - in production use pyotp)
        secret = base64.b32encode(secrets.token_bytes(32)).decode('utf-8')

        # Generate recovery codes
        recovery_codes = [secrets.token_hex(4).upper() for _ in range(8)]

        # In production, you would use qrcode library to generate actual QR code
        # For now, return a placeholder
        qr_code_url = f"data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'><rect width='200' height='200' fill='white'/><text x='100' y='100' text-anchor='middle' dy='.3em'>MFA Setup</text></svg>"

        logger.info(f"MFA setup initiated for user: {user_id}")

        return {
            "secret": secret,
            "qr_code_url": qr_code_url,
            "recovery_codes": recovery_codes
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error setting up MFA: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error setting up MFA"
        )

# ============= VERIFY MFA =============

@router.post(
    "/verify",
    summary="Verify and enable MFA"
)
async def verify_mfa(
    mfa_data: MFAVerifyRequest,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """
    Verify MFA code and enable MFA for user

    **Request:**
    ```json
    {
      "code": "123456",
      "secret": "JBSWY3DPEBLW64TMMQ======"
    }
    ```

    **Returns:** Confirmation of MFA enablement
    """

    user_id = current_user["user_id"]

    # In production, verify the TOTP code against the secret
    # For now, accept any 6-digit code
    if len(mfa_data.code) != 6 or not mfa_data.code.isdigit():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid code format"
        )

    try:
        user = db.query(User).filter(User.user_id == user_id).first()

        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found"
            )

        # Store MFA secret and enable MFA
        user.is_mfa_enabled = True
        user.mfa_secret = mfa_data.secret
        user.updated_at = datetime.utcnow()

        db.commit()

        logger.info(f"MFA enabled for user: {user_id}")

        return {
            "status": "enabled",
            "message": "MFA has been successfully enabled"
        }

    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        logger.error(f"Error verifying MFA: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error enabling MFA"
        )

# ============= DISABLE MFA =============

@router.post(
    "/disable",
    summary="Disable MFA"
)
async def disable_mfa(
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """
    Disable MFA for current user

    **Returns:** Confirmation of MFA disablement
    """

    user_id = current_user["user_id"]

    try:
        user = db.query(User).filter(User.user_id == user_id).first()

        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found"
            )

        # Disable MFA
        user.is_mfa_enabled = False
        user.mfa_secret = None
        user.updated_at = datetime.utcnow()

        db.commit()

        logger.info(f"MFA disabled for user: {user_id}")

        return {
            "status": "disabled",
            "message": "MFA has been successfully disabled"
        }

    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        logger.error(f"Error disabling MFA: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error disabling MFA"
        )

print("✓ MFA endpoints loaded")
print("  - GET /mfa/status - Get MFA status")
print("  - POST /mfa/setup - Setup MFA")
print("  - POST /mfa/verify - Verify and enable MFA")
print("  - POST /mfa/disable - Disable MFA")
