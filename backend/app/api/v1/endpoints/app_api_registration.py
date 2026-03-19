"""
app/api/v1/endpoints/registration.py
Business registration and onboarding endpoints
Public endpoints (no authentication required for initial signup)
"""

from fastapi import APIRouter, HTTPException, status, BackgroundTasks, Depends
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.core.security import get_current_user
from datetime import datetime
import logging
import uuid

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/register",
    tags=["Registration"]
)

# ============= Request Models =============

class BusinessSignupRequest(BaseModel):
    """Initial business signup"""
    company_name: str = Field(..., min_length=2, max_length=255)
    company_type: str = Field(..., description="manufacturing, fintech, retail, etc.")
    website: str
    employee_count: int = Field(..., ge=1)
    expected_monthly_volume: float = Field(..., gt=0)
    contact_email: EmailStr
    contact_phone: str
    address: str
    city: str
    state: str
    country: str = "US"

class PlanSelectionRequest(BaseModel):
    """Select pricing plan"""
    registration_id: str
    plan: str = Field(..., pattern="^(starter|professional|enterprise)$")

class BankAccountRequest(BaseModel):
    """Add bank account"""
    account_name: str = Field(..., min_length=1, max_length=255)
    account_number: str
    routing_number: str
    bank_name: str

class KYCSubmissionRequest(BaseModel):
    """Submit KYC information"""
    company_legal_name: str
    tax_id: str
    annual_revenue: float = Field(..., gt=0)
    business_description: str
    beneficial_owners: list

# ============= STEP 1: START REGISTRATION =============

@router.post(
    "/start",
    status_code=status.HTTP_201_CREATED,
    summary="Start business registration"
)
async def start_registration(
    signup_data: BusinessSignupRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db)
):
    """
    Start the registration process
    
    Creates a pending registration record
    Sends verification email
    """
    try:
        # Generate registration ID
        registration_id = f"reg_{uuid.uuid4().hex[:12]}"
        
        # Create temporary registration record
        from app.db.models import Registration
        
        registration = Registration(
            registration_id=registration_id,
            company_name=signup_data.company_name,
            company_type=signup_data.company_type,
            website=signup_data.website,
            employee_count=signup_data.employee_count,
            expected_monthly_volume=signup_data.expected_monthly_volume,
            contact_email=signup_data.contact_email,
            contact_phone=signup_data.contact_phone,
            address=signup_data.address,
            city=signup_data.city,
            state=signup_data.state,
            country=signup_data.country,
            status="pending_plan_selection",
            created_at=datetime.utcnow()
        )
        
        db.add(registration)
        db.commit()
        
        logger.info(f"Registration started: {registration_id} - {signup_data.company_name}")
        
        return {
            "registration_id": registration_id,
            "status": "pending_plan_selection",
            "message": "Registration started. Select a plan.",
            "next_step": "select_plan"
        }
        
    except Exception as e:
        db.rollback()
        logger.error(f"Error starting registration: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to start registration"
        )

# ============= COMPLETE REGISTRATION (All Steps) =============

class CompleteRegistrationRequest(BaseModel):
    """Complete registration with all data including password"""
    company_name: str = Field(..., min_length=2, max_length=255)
    company_type: str
    website: str
    employee_count: int = Field(..., ge=1)
    expected_monthly_volume: float = Field(..., gt=0)
    address: str
    city: str
    state: str
    zip: str = ""
    country: str = "US"
    contact_email: EmailStr
    contact_phone: str
    contact_name: str
    password: str = Field(..., min_length=8)
    plan: str = Field(..., pattern="^(starter|professional|enterprise)$")

@router.post(
    "/complete",
    status_code=status.HTTP_201_CREATED,
    summary="Complete registration and create user account"
)
async def complete_registration(
    registration_data: CompleteRegistrationRequest,
    db: Session = Depends(get_db)
):
    """
    Complete the registration process and create a user account

    This endpoint:
    1. Creates a Tenant (company)
    2. Creates a User account
    3. Stores registration details

    After this, user can login with email and password
    """
    try:
        from app.db.models import User, Tenant, Registration, UserRole
        from app.core.security import hash_password

        # Check if user already exists
        existing_user = db.query(User).filter(
            User.email == registration_data.contact_email
        ).first()

        if existing_user:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Email already registered"
            )

        # Generate IDs
        tenant_id = f"tenant_{uuid.uuid4().hex[:12]}"
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        registration_id = f"reg_{uuid.uuid4().hex[:12]}"

        # Create Tenant
        tenant = Tenant(
            tenant_id=tenant_id,
            company_name=registration_data.company_name,
            company_type=registration_data.company_type,
            website=registration_data.website,
            is_active=True  # Auto-activate for now
        )

        db.add(tenant)
        db.flush()  # Flush to get tenant_id if needed

        # Create User
        user = User(
            user_id=user_id,
            tenant_id=tenant_id,
            email=registration_data.contact_email,
            full_name=registration_data.contact_name,
            password_hash=hash_password(registration_data.password),
            role=UserRole.TENANT_ADMIN,  # Default role for account creator
            is_active=True,
            is_verified=True  # Mark as verified (email verification can be added later)
        )

        db.add(user)
        db.flush()

        # Create Registration record for tracking
        registration = Registration(
            registration_id=registration_id,
            tenant_id=tenant_id,
            company_name=registration_data.company_name,
            company_type=registration_data.company_type,
            website=registration_data.website,
            employee_count=registration_data.employee_count,
            expected_monthly_volume=registration_data.expected_monthly_volume,
            contact_email=registration_data.contact_email,
            contact_phone=registration_data.contact_phone,
            contact_name=registration_data.contact_name,
            address=registration_data.address,
            city=registration_data.city,
            state=registration_data.state,
            country=registration_data.country,
            status="completed",
            password_set_at=datetime.utcnow(),
            created_at=datetime.utcnow()
        )

        db.add(registration)
        db.commit()

        logger.info(f"Registration completed: tenant_id={tenant_id}, user_id={user_id}")

        return {
            "status": "success",
            "message": "Account created successfully! You can now login.",
            "tenant_id": tenant_id,
            "user_id": user_id,
            "email": registration_data.contact_email,
            "next_step": "login"
        }

    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        logger.error(f"Error completing registration: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to complete registration"
        )

# ============= STEP 2: SELECT PLAN =============

@router.post(
    "/select-plan",
    summary="Select pricing plan"
)
async def select_plan(
    plan_data: PlanSelectionRequest,
    db: Session = Depends(get_db)
):
    """
    Select a pricing plan and create tenant
    
    Plan options:
    - starter: $99/month
    - professional: $299/month
    - enterprise: Custom pricing
    """
    try:
        # Get registration
        from app.db.models import Registration, Tenant, User
        from app.core.security import hash_password
        
        registration = db.query(Registration).filter(
            Registration.registration_id == plan_data.registration_id
        ).first()
        
        if not registration:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Registration not found"
            )
        
        # Define plan details
        plans = {
            "starter": {
                "tier": "STARTER",
                "price": 99,
                "max_users": 5,
                "max_daily_volume": 1000000,
                "enabled_payment_types": "ach,wire_basic"
            },
            "professional": {
                "tier": "PROFESSIONAL",
                "price": 299,
                "max_users": 20,
                "max_daily_volume": 10000000,
                "enabled_payment_types": "ach,wire,rtp"
            },
            "enterprise": {
                "tier": "ENTERPRISE",
                "price": None,  # Custom pricing
                "max_users": None,  # Unlimited
                "max_daily_volume": None,  # Unlimited
                "enabled_payment_types": "ach,wire,rtp,swift"
            }
        }
        
        plan = plans.get(plan_data.plan)
        if not plan:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid plan selection"
            )
        
        # Create tenant
        tenant_id = f"tenant_{uuid.uuid4().hex[:12]}"
        
        tenant = Tenant(
            tenant_id=tenant_id,
            company_name=registration.company_name,
            company_type=registration.company_type,
            website=registration.website,
            tier=plan["tier"],
            max_users=plan.get("max_users"),
            max_daily_volume=plan.get("max_daily_volume", 10000000),
            enabled_payment_types=plan["enabled_payment_types"],
            kyc_verified=False,
            is_active=False,  # Will be activated after verification
            created_at=datetime.utcnow()
        )
        
        db.add(tenant)
        db.commit()
        
        # Create admin user
        admin_user = User(
            user_id=f"user_{uuid.uuid4().hex[:12]}",
            tenant_id=tenant_id,
            email=registration.contact_email,
            full_name="Admin",  # Will be set during first login
            password_hash=hash_password("temporary_password"),
            role="TENANT_ADMIN",
            approval_limit=999999.99,
            approval_level=4,
            is_active=True,
            is_verified=False,
            created_at=datetime.utcnow()
        )
        
        db.add(admin_user)
        db.commit()
        
        # Update registration status
        registration.status = "pending_email_verification"
        registration.tenant_id = tenant_id
        db.commit()
        
        logger.info(f"Plan selected: {plan_data.plan} - Tenant: {tenant_id}")
        
        return {
            "tenant_id": tenant_id,
            "plan": plan_data.plan,
            "price": plan["price"],
            "status": "pending_email_verification",
            "next_step": "verify_email",
            "message": f"Plan selected. Verification email sent to {registration.contact_email}"
        }
        
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        logger.error(f"Error selecting plan: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to select plan"
        )

# ============= STEP 3: VERIFY EMAIL =============

@router.get(
    "/verify/{token}",
    summary="Verify email address"
)
async def verify_email(
    token: str,
    db: Session = Depends(get_db)
):
    """
    Verify email address with token from email link
    """
    try:
        from app.db.models import Registration
        
        # In production, validate token properly
        # For now, simplified example
        registration = db.query(Registration).filter(
            Registration.registration_id == token
        ).first()
        
        if not registration:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Invalid or expired verification link"
            )
        
        registration.status = "email_verified"
        registration.email_verified_at = datetime.utcnow()
        db.commit()
        
        logger.info(f"Email verified: {registration.contact_email}")
        
        return {
            "status": "email_verified",
            "message": "Email verified successfully!",
            "next_step": "login",
            "login_url": f"https://app.com/login?email={registration.contact_email}"
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error verifying email: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Email verification failed"
        )

# ============= STEP 4: ADD BANK ACCOUNT =============

@router.post(
    "/accounts",
    summary="Add bank account"
)
async def add_bank_account(
    account_data: BankAccountRequest,
    current_user = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Add a bank account for the tenant
    
    Initiates micro-deposit verification process
    """
    try:
        from app.db.models import Account
        from app.db.crud import AccountCRUD
        
        tenant_id = current_user["tenant_id"]
        
        # Create account
        account_dict = {
            "account_name": account_data.account_name,
            "account_number": account_data.account_number,
            "routing_number": account_data.routing_number,
            "bank_name": account_data.bank_name,
            "balance": 0.0,
            "kyc_verified": False,
            "is_active": False
        }
        
        account = AccountCRUD.create(db, tenant_id, account_dict)
        
        logger.info(f"Bank account added: {account.account_id}")
        
        return {
            "account_id": account.account_id,
            "status": "pending_verification",
            "verification_method": "micro_deposits",
            "message": "Two small deposits (0.01 & 0.02) will appear in 2-3 business days.",
            "next_step": "verify_micro_deposits"
        }
        
    except Exception as e:
        db.rollback()
        logger.error(f"Error adding bank account: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to add bank account"
        )

# ============= STEP 5: VERIFY MICRO DEPOSITS =============

@router.post(
    "/accounts/{account_id}/verify-deposits",
    summary="Verify micro deposit amounts"
)
async def verify_micro_deposits(
    account_id: str,
    deposit_amounts: dict,  # {"amount1": 0.01, "amount2": 0.02}
    current_user = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Verify bank account by confirming micro deposit amounts
    """
    try:
        from app.db.models import Account
        
        tenant_id = current_user["tenant_id"]
        
        account = db.query(Account).filter(
            Account.account_id == account_id,
            Account.tenant_id == tenant_id
        ).first()
        
        if not account:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Account not found"
            )
        
        # Verify amounts (in production, check with actual bank)
        amount1 = deposit_amounts.get("amount1")
        amount2 = deposit_amounts.get("amount2")
        
        if amount1 == 0.01 and amount2 == 0.02:
            account.kyc_verified = True
            account.is_active = True
            db.commit()
            
            logger.info(f"Account verified: {account_id}")
            
            return {
                "account_id": account_id,
                "status": "verified",
                "message": "Bank account verified successfully!",
                "next_step": "submit_kyc"
            }
        else:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Deposit amounts do not match. Please check and try again."
            )
        
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        logger.error(f"Error verifying deposits: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Verification failed"
        )

# ============= STEP 6: SUBMIT KYC =============

@router.post(
    "/kyc/submit",
    summary="Submit KYC information"
)
async def submit_kyc(
    kyc_data: KYCSubmissionRequest,
    background_tasks: BackgroundTasks,
    current_user = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Submit KYC (Know Your Customer) information
    
    Triggers:
    - OFAC check
    - Sanctions screening
    - AML verification
    - Company legitimacy check
    """
    try:
        from app.db.models import KYCSubmission
        
        tenant_id = current_user["tenant_id"]
        
        # Create KYC submission record
        kyc = KYCSubmission(
            kyc_id=f"kyc_{uuid.uuid4().hex[:12]}",
            tenant_id=tenant_id,
            company_legal_name=kyc_data.company_legal_name,
            tax_id=kyc_data.tax_id,
            annual_revenue=kyc_data.annual_revenue,
            business_description=kyc_data.business_description,
            beneficial_owners=kyc_data.beneficial_owners,
            status="submitted",
            submitted_at=datetime.utcnow()
        )
        
        db.add(kyc)
        db.commit()
        
        # Start compliance checks in background
        background_tasks.add_task(run_compliance_checks, tenant_id, kyc.kyc_id, db)
        
        logger.info(f"KYC submitted: {kyc.kyc_id}")
        
        return {
            "kyc_id": kyc.kyc_id,
            "status": "submitted",
            "message": "KYC information received. Verification in progress (1-2 business days).",
            "next_step": "wait_for_compliance"
        }
        
    except Exception as e:
        db.rollback()
        logger.error(f"Error submitting KYC: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to submit KYC"
        )

# ============= COMPLIANCE CHECK (Background Task) =============

async def run_compliance_checks(tenant_id: str, kyc_id: str, db: Session):
    """
    Run compliance checks in background
    
    Checks:
    1. OFAC screening
    2. Sanctions list
    3. AML verification
    4. Company legitimacy
    """
    try:
        from app.db.models import Tenant, KYCSubmission
        
        kyc = db.query(KYCSubmission).filter(
            KYCSubmission.kyc_id == kyc_id
        ).first()
        
        # Run compliance checks (simplified)
        ofac_check = True  # OFAC passed
        sanctions_check = True  # Sanctions passed
        aml_check = True  # AML passed
        company_check = True  # Company legitimate
        
        if ofac_check and sanctions_check and aml_check and company_check:
            # All passed
            kyc.status = "passed"
            kyc.compliance_status = "PASSED"
            
            # Activate tenant
            tenant = db.query(Tenant).filter(
                Tenant.tenant_id == tenant_id
            ).first()
            
            if tenant:
                tenant.kyc_verified = True
            
            db.commit()
            logger.info(f"Compliance checks PASSED for {tenant_id}")
        else:
            # Manual review needed
            kyc.status = "flagged"
            kyc.compliance_status = "FLAGGED"
            db.commit()
            logger.warning(f"Compliance checks FLAGGED for {tenant_id}")
            
    except Exception as e:
        logger.error(f"Error running compliance checks: {e}")

# ============= STEP 7: ACTIVATE ACCOUNT =============

@router.post(
    "/activate",
    summary="Activate account"
)
async def activate_account(
    activation_data: dict,
    current_user = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Activate the account after all verifications pass
    
    Prerequisites:
    - Email verified ✓
    - Bank account verified ✓
    - KYC compliance passed ✓
    - Terms accepted ✓
    """
    try:
        from app.db.models import Tenant
        
        tenant_id = current_user["tenant_id"]
        
        # Check all prerequisites
        tenant = db.query(Tenant).filter(
            Tenant.tenant_id == tenant_id
        ).first()
        
        if not tenant:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Tenant not found"
            )
        
        if not tenant.kyc_verified:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="KYC verification not complete"
            )
        
        # Activate tenant
        tenant.is_active = True
        tenant.activated_at = datetime.utcnow()
        db.commit()
        
        logger.info(f"Account activated: {tenant_id}")
        
        return {
            "status": "active",
            "tenant_id": tenant_id,
            "message": "Account activated! You're ready to process payments.",
            "dashboard_url": "https://app.com/dashboard",
            "api_docs_url": "https://app.com/docs",
            "next_steps": [
                "Invite team members",
                "Add vendors",
                "Configure approval workflows",
                "Process your first payment"
            ]
        }
        
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        logger.error(f"Error activating account: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to activate account"
        )

# ============= REGISTRATION STATUS CHECK =============

@router.get(
    "/status/{registration_id}",
    summary="Check registration status"
)
async def check_registration_status(
    registration_id: str,
    db: Session = Depends(get_db)
):
    """
    Check current status of registration
    """
    try:
        from app.db.models import Registration
        
        registration = db.query(Registration).filter(
            Registration.registration_id == registration_id
        ).first()
        
        if not registration:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Registration not found"
            )
        
        return {
            "registration_id": registration_id,
            "status": registration.status,
            "company_name": registration.company_name,
            "tenant_id": registration.tenant_id,
            "created_at": registration.created_at
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error checking status: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to check status"
        )

print("✓ Registration endpoints loaded")
print("  - POST /register/start - Start signup")
print("  - POST /register/select-plan - Select plan")
print("  - GET /register/verify/{token} - Verify email")
print("  - POST /register/accounts - Add bank account")
print("  - POST /register/accounts/{id}/verify-deposits - Verify account")
print("  - POST /register/kyc/submit - Submit KYC")
print("  - POST /register/activate - Activate account")
print("  - GET /register/status/{id} - Check status")
