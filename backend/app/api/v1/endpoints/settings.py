"""
app/api/v1/endpoints/settings.py
HTTP endpoints for user and tenant settings management
"""

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, EmailStr
from sqlalchemy.orm import Session
from datetime import datetime
import logging

from app.db.database import get_db
from app.core.security import get_current_user, check_permission
from app.db.models import User, Tenant, Account

logger = logging.getLogger(__name__)

# ============= Request Models =============

class AccountSettingsRequest(BaseModel):
    full_name: str = None
    email: EmailStr = None
    phone: str = None

class CompanySettingsRequest(BaseModel):
    company_name: str = None
    website: str = None
    industry: str = None
    employee_count: str = None

class BankSettingsRequest(BaseModel):
    bank_name: str = None
    account_number: str = None
    routing_number: str = None
    account_holder: str = None

class KYCSettingsRequest(BaseModel):
    business_type: str = None
    tax_id: str = None
    annual_volume: str = None
    document_url: str = None

# ============= Router =============

router = APIRouter(
    prefix="/settings",
    tags=["Settings"]
)

# ============= GET ACCOUNT SETTINGS =============

@router.get(
    "/account",
    summary="Get account settings"
)
async def get_account_settings(
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    _: None = Depends(check_permission("settings:view"))
):
    """
    Get current user's account settings

    **Required Permission:** settings:view

    **Response:** Account settings including email, name, phone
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
            "user_id": user.user_id,
            "full_name": user.full_name,
            "email": user.email,
            "phone": user.phone or "",
            "role": user.role.value if user.role else "viewer",
            "created_at": user.created_at.isoformat() if user.created_at else None
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error retrieving account settings: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error retrieving account settings"
        )

# ============= UPDATE ACCOUNT SETTINGS =============

@router.put(
    "/account",
    summary="Update account settings"
)
async def update_account_settings(
    settings_data: AccountSettingsRequest,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    _: None = Depends(check_permission("settings:edit"))
):
    """
    Update user's account settings

    **Required Permission:** settings:edit

    **Request:**
    ```json
    {
      "full_name": "John Doe",
      "email": "john@example.com",
      "phone": "555-1234"
    }
    ```

    **Response:** Updated account settings
    """

    user_id = current_user["user_id"]

    try:
        user = db.query(User).filter(User.user_id == user_id).first()

        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found"
            )

        # Update fields if provided
        if settings_data.full_name:
            user.full_name = settings_data.full_name
        if settings_data.email:
            user.email = settings_data.email
        if settings_data.phone:
            user.phone = settings_data.phone

        user.updated_at = datetime.utcnow()
        db.commit()

        logger.info(f"Account settings updated for user: {user_id}")

        return {
            "status": "updated",
            "user_id": user_id,
            "message": "Account settings updated successfully"
        }

    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        logger.error(f"Error updating account settings: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error updating account settings"
        )

# ============= GET COMPANY SETTINGS =============

@router.get(
    "/company",
    summary="Get company settings"
)
async def get_company_settings(
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    _: None = Depends(check_permission("settings:view"))
):
    """
    Get current tenant's company settings

    **Required Permission:** settings:view

    **Response:** Company settings
    """

    tenant_id = current_user["tenant_id"]

    try:
        tenant = db.query(Tenant).filter(Tenant.tenant_id == tenant_id).first()

        if not tenant:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Company not found"
            )

        return {
            "tenant_id": tenant.tenant_id,
            "company_name": tenant.company_name,
            "website": tenant.website or "",
            "industry": tenant.industry or "",
            "employee_count": tenant.employee_count or "",
            "status": "Active" if tenant.is_active else "Inactive",
            "created_at": tenant.created_at.isoformat() if tenant.created_at else None
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error retrieving company settings: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error retrieving company settings"
        )

# ============= UPDATE COMPANY SETTINGS =============

@router.put(
    "/company",
    summary="Update company settings"
)
async def update_company_settings(
    settings_data: CompanySettingsRequest,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    _: None = Depends(check_permission("settings:edit"))
):
    """
    Update tenant's company settings

    **Required Permission:** settings:edit

    **Request:**
    ```json
    {
      "company_name": "Acme Corp",
      "website": "https://acme.com",
      "industry": "Technology",
      "employee_count": "100-500"
    }
    ```

    **Response:** Updated company settings
    """

    tenant_id = current_user["tenant_id"]

    try:
        tenant = db.query(Tenant).filter(Tenant.tenant_id == tenant_id).first()

        if not tenant:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Company not found"
            )

        # Update fields if provided
        if settings_data.company_name:
            tenant.company_name = settings_data.company_name
        if settings_data.website:
            tenant.website = settings_data.website
        if settings_data.industry:
            tenant.industry = settings_data.industry
        if settings_data.employee_count:
            tenant.employee_count = settings_data.employee_count

        tenant.updated_at = datetime.utcnow()
        db.commit()

        logger.info(f"Company settings updated for tenant: {tenant_id}")

        return {
            "status": "updated",
            "tenant_id": tenant_id,
            "message": "Company settings updated successfully"
        }

    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        logger.error(f"Error updating company settings: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error updating company settings"
        )

# ============= GET BANK SETTINGS =============

@router.get(
    "/bank",
    summary="Get bank settings"
)
async def get_bank_settings(
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    _: None = Depends(check_permission("settings:view"))
):
    """
    Get current tenant's bank settings

    **Required Permission:** settings:view

    **Response:** Bank settings
    """

    tenant_id = current_user["tenant_id"]

    try:
        tenant = db.query(Tenant).filter(Tenant.tenant_id == tenant_id).first()

        if not tenant:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Company not found"
            )

        return {
            "tenant_id": tenant.tenant_id,
            "bank_name": tenant.bank_name or "",
            "account_number": tenant.account_number or "N/A",
            "routing_number": tenant.routing_number or "N/A",
            "account_holder": tenant.account_holder or "",
            "verified": tenant.bank_verified or False
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error retrieving bank settings: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error retrieving bank settings"
        )

# ============= UPDATE BANK SETTINGS =============

@router.put(
    "/bank",
    summary="Update bank settings"
)
async def update_bank_settings(
    settings_data: BankSettingsRequest,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    _: None = Depends(check_permission("settings:edit"))
):
    """
    Update tenant's bank settings

    **Required Permission:** settings:edit

    **Request:**
    ```json
    {
      "bank_name": "First National Bank",
      "account_number": "1234567890",
      "routing_number": "021000021",
      "account_holder": "Acme Corp"
    }
    ```

    **Response:** Updated bank settings
    """

    tenant_id = current_user["tenant_id"]

    try:
        tenant = db.query(Tenant).filter(Tenant.tenant_id == tenant_id).first()

        if not tenant:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Company not found"
            )

        # Update fields if provided
        if settings_data.bank_name:
            tenant.bank_name = settings_data.bank_name
        if settings_data.account_number:
            tenant.account_number = settings_data.account_number
        if settings_data.routing_number:
            tenant.routing_number = settings_data.routing_number
        if settings_data.account_holder:
            tenant.account_holder = settings_data.account_holder

        tenant.updated_at = datetime.utcnow()
        db.commit()

        # Also create/update a bank account record for payment creation
        if settings_data.account_number:
            # Check if account already exists
            existing_account = db.query(Account).filter(
                Account.tenant_id == tenant_id,
                Account.account_number == settings_data.account_number
            ).first()

            if not existing_account:
                # Create new account with initial balance of $500,000
                initial_balance = 500000.0
                account = Account(
                    tenant_id=tenant_id,
                    account_name=settings_data.account_holder or "Primary Account",
                    account_number=settings_data.account_number,
                    routing_number=settings_data.routing_number or "",
                    bank_name=settings_data.bank_name or "Bank",
                    balance=initial_balance,
                    available_balance=initial_balance,
                    daily_ach_limit=100000.0,
                    daily_ach_used=0.0,
                    daily_wire_limit=1000000.0,
                    daily_wire_used=0.0,
                    daily_rtp_limit=50000.0,
                    daily_rtp_used=0.0,
                    monthly_limit=2000000.0,
                    monthly_used=0.0,
                    is_active=True
                )
                db.add(account)
                db.commit()
                logger.info(f"Created bank account for tenant: {tenant_id} with initial balance: ${initial_balance:,.2f}")
            else:
                # Update existing account
                if settings_data.bank_name:
                    existing_account.bank_name = settings_data.bank_name
                if settings_data.routing_number:
                    existing_account.routing_number = settings_data.routing_number
                if settings_data.account_holder:
                    existing_account.account_name = settings_data.account_holder
                db.commit()
                logger.info(f"Updated bank account for tenant: {tenant_id}")

        logger.info(f"Bank settings updated for tenant: {tenant_id}")

        return {
            "status": "updated",
            "tenant_id": tenant_id,
            "message": "Bank settings updated successfully"
        }

    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        logger.error(f"Error updating bank settings: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error updating bank settings"
        )

# ============= GET KYC SETTINGS =============

@router.get(
    "/kyc",
    summary="Get KYC settings"
)
async def get_kyc_settings(
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    _: None = Depends(check_permission("settings:view"))
):
    """
    Get current tenant's KYC settings

    **Required Permission:** settings:view

    **Response:** KYC settings and verification status
    """

    tenant_id = current_user["tenant_id"]

    try:
        tenant = db.query(Tenant).filter(Tenant.tenant_id == tenant_id).first()

        if not tenant:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Company not found"
            )

        return {
            "tenant_id": tenant.tenant_id,
            "business_type": tenant.business_type or "N/A",
            "tax_id": tenant.tax_id or "N/A",
            "annual_volume": tenant.annual_volume or "N/A",
            "kyc_verified": tenant.kyc_verified or False,
            "kyc_verified_at": tenant.kyc_verified_at.isoformat() if tenant.kyc_verified_at else None,
            "kyc_status": "Verified" if tenant.kyc_verified else "Pending"
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error retrieving KYC settings: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error retrieving KYC settings"
        )

# ============= UPDATE KYC SETTINGS =============

@router.put(
    "/kyc",
    summary="Update KYC settings"
)
async def update_kyc_settings(
    settings_data: KYCSettingsRequest,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    _: None = Depends(check_permission("settings:edit"))
):
    """
    Update tenant's KYC settings

    **Required Permission:** settings:edit

    **Request:**
    ```json
    {
      "business_type": "Corporation",
      "tax_id": "12-3456789",
      "annual_volume": "1m-5m",
      "document_url": "https://storage.example.com/kyc-doc.pdf"
    }
    ```

    **Response:** Updated KYC settings
    """

    tenant_id = current_user["tenant_id"]

    try:
        tenant = db.query(Tenant).filter(Tenant.tenant_id == tenant_id).first()

        if not tenant:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Company not found"
            )

        # Update fields if provided
        if settings_data.business_type:
            tenant.business_type = settings_data.business_type
        if settings_data.tax_id:
            tenant.tax_id = settings_data.tax_id
        if settings_data.annual_volume:
            tenant.annual_volume = settings_data.annual_volume
        if settings_data.document_url:
            tenant.kyc_document_url = settings_data.document_url

        tenant.updated_at = datetime.utcnow()
        db.commit()

        logger.info(f"KYC settings updated for tenant: {tenant_id}")

        return {
            "status": "updated",
            "tenant_id": tenant_id,
            "message": "KYC settings updated successfully"
        }

    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        logger.error(f"Error updating KYC settings: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error updating KYC settings"
        )

print("✓ Settings endpoints loaded")
print("  - GET /settings/account - Get account settings")
print("  - PUT /settings/account - Update account settings")
print("  - GET /settings/company - Get company settings")
print("  - PUT /settings/company - Update company settings")
print("  - GET /settings/bank - Get bank settings")
print("  - PUT /settings/bank - Update bank settings")
print("  - GET /settings/kyc - Get KYC settings")
print("  - PUT /settings/kyc - Update KYC settings")
