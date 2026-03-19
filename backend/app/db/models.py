"""
app/db/models.py
SQLAlchemy ORM models for all entities
Multi-tenant architecture with proper relationships
"""

from sqlalchemy import (
    Column, String, Integer, Float, DateTime, Boolean,
    ForeignKey, Text, Enum, Index, CheckConstraint,
    UniqueConstraint, Table, JSON
)
from sqlalchemy.orm import relationship, mapped_column
from datetime import datetime
import enum
import uuid

# Import Base from database.py instead of creating a new one
# This ensures all models are registered with the same Base instance
from app.db.database import Base

# ============= Enums =============

class PaymentStatus(str, enum.Enum):
    CREATED = "created"
    PENDING = "pending"
    VALIDATED = "validated"
    COMPLIANCE_CHECK = "compliance_check"
    FRAUD_ANALYSIS = "fraud_analysis"
    AWAITING_APPROVAL = "awaiting_approval"
    APPROVED = "approved"
    PROCESSING = "processing"
    SETTLED = "settled"
    FAILED = "failed"
    CANCELLED = "cancelled"

class PaymentType(str, enum.Enum):
    ACH = "ach"
    WIRE = "wire"
    RTP = "rtp"
    SWIFT = "swift"
    CARD = "card"
    BILL_PAY = "bill_pay"

class ApprovalStatus(str, enum.Enum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"

class ComplianceStatus(str, enum.Enum):
    PASSED = "passed"
    FLAGGED = "flagged"
    BLOCKED = "blocked"
    ESCALATED = "escalated"

class UserRole(str, enum.Enum):
    TENANT_ADMIN = "tenant_admin"
    FINANCE_MANAGER = "finance_manager"
    APPROVER = "approver"
    DIRECTOR = "director"
    CFO = "cfo"
    ACCOUNTANT = "accountant"
    AUDITOR = "auditor"
    VENDOR_MANAGER = "vendor_manager"
    API_USER = "api_user"
    VIEWER = "viewer"

class TenantTier(str, enum.Enum):
    STARTER = "starter"
    PROFESSIONAL = "professional"
    ENTERPRISE = "enterprise"

class InvitationStatus(str, enum.Enum):
    PENDING = "pending"
    ACCEPTED = "accepted"
    EXPIRED = "expired"
    REVOKED = "revoked"

# ============= TENANT (Organization) =============

class Tenant(Base):
    """
    Represents a single organization/company using the platform
    """
    __tablename__ = "tenants"
    
    # Primary Key
    tenant_id = Column(String(255), primary_key=True, default=lambda: f"tenant_{uuid.uuid4().hex[:12]}")
    
    # Company Information
    company_name = Column(String(255), nullable=False)
    company_type = Column(String(100))  # manufacturing, fintech, retail, etc.
    website = Column(String(255))
    
    # Tier & Limits
    tier = Column(Enum(TenantTier), default=TenantTier.PROFESSIONAL)
    max_daily_volume = Column(Float, default=1000000.0)  # Max daily transaction volume
    max_transaction_amount = Column(Float, default=500000.0)  # Max per transaction
    max_users = Column(Integer, default=20)
    
    # Features
    enabled_payment_types = Column(String(500), default="ach,wire")  # Comma-separated
    
    # Approval Configuration
    auto_approval_threshold = Column(Float, default=2500.0)
    
    # Compliance & KYC
    kyc_verified = Column(Boolean, default=False)
    kyc_verified_at = Column(DateTime, nullable=True)
    aml_enabled = Column(Boolean, default=True)
    sanctions_screening_enabled = Column(Boolean, default=True)

    # Business Details
    industry = Column(String(100))
    employee_count = Column(String(50))
    business_type = Column(String(100))
    tax_id = Column(String(50))
    annual_volume = Column(String(50))

    # Bank Account Details
    bank_name = Column(String(255))
    account_number = Column(String(255))
    routing_number = Column(String(9))
    account_holder = Column(String(255))
    bank_verified = Column(Boolean, default=False)
    
    # Branding
    logo_url = Column(String(500))
    primary_color = Column(String(10), default="#1e3a8a")
    custom_domain = Column(String(255))
    
    # API Access
    api_enabled = Column(Boolean, default=False)
    webhook_enabled = Column(Boolean, default=False)
    
    # Status
    is_active = Column(Boolean, default=True)
    
    # Metadata
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    users = relationship("User", back_populates="tenant", cascade="all, delete-orphan")
    accounts = relationship("Account", back_populates="tenant", cascade="all, delete-orphan")
    payments = relationship("Payment", back_populates="tenant", cascade="all, delete-orphan")
    vendors = relationship("Vendor", back_populates="tenant", cascade="all, delete-orphan")
    team_invitations = relationship("TeamInvitation", back_populates="tenant", cascade="all, delete-orphan")
    approval_workflows = relationship("ApprovalWorkflow", back_populates="tenant", cascade="all, delete-orphan")
    
    __table_args__ = (
        UniqueConstraint('company_name', name='uq_tenant_company_name'),
    )

# ============= USER =============

class User(Base):
    """
    User within a tenant
    """
    __tablename__ = "users"
    
    # Primary Key
    user_id = Column(String(255), primary_key=True, default=lambda: f"user_{uuid.uuid4().hex[:12]}")
    
    # Foreign Key
    tenant_id = Column(String(255), ForeignKey("tenants.tenant_id"), nullable=False)
    
    # User Information
    email = Column(String(255), nullable=False)
    full_name = Column(String(255), nullable=False)
    phone = Column(String(20))  # Phone number
    password_hash = Column(String(500), nullable=False)

    # Role & Permissions
    role = Column(Enum(UserRole), default=UserRole.VIEWER)
    
    # Approval Authority
    approval_limit = Column(Float, default=10000.0)  # Max they can approve
    approval_level = Column(Integer, default=1)  # 1=Manager, 2=Director, 3=VP, 4=CFO
    
    # Account Status
    is_active = Column(Boolean, default=True)
    is_verified = Column(Boolean, default=False)
    is_mfa_enabled = Column(Boolean, default=False)
    mfa_secret = Column(String(500))  # MFA secret key for TOTP

    # Tracking
    last_login = Column(DateTime)
    last_login_ip = Column(String(45))
    
    # Metadata
    department = Column(String(100))
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    tenant = relationship("Tenant", back_populates="users")
    approvals = relationship("Approval", back_populates="approver")
    
    __table_args__ = (
        UniqueConstraint('tenant_id', 'email', name='uq_user_email_per_tenant'),
        Index('idx_user_tenant_email', 'tenant_id', 'email'),
    )

# ============= ACCOUNT =============

class Account(Base):
    """
    Bank account belonging to a tenant
    """
    __tablename__ = "accounts"
    
    account_id = Column(String(255), primary_key=True, default=lambda: f"acc_{uuid.uuid4().hex[:12]}")
    tenant_id = Column(String(255), ForeignKey("tenants.tenant_id"), nullable=False)
    
    # Account Info
    account_name = Column(String(255), nullable=False)
    account_number = Column(String(255), nullable=False)  # Encrypted
    routing_number = Column(String(9))
    
    # Bank Info
    bank_name = Column(String(255))
    bank_routing = Column(String(9))
    
    # Balance & Limits
    balance = Column(Float, default=0.0)
    available_balance = Column(Float, default=0.0)
    
    daily_ach_limit = Column(Float, default=100000.0)
    daily_wire_limit = Column(Float, default=1000000.0)
    daily_rtp_limit = Column(Float, default=50000.0)
    monthly_limit = Column(Float, default=2000000.0)
    
    daily_ach_used = Column(Float, default=0.0)
    daily_wire_used = Column(Float, default=0.0)
    daily_rtp_used = Column(Float, default=0.0)
    monthly_used = Column(Float, default=0.0)
    
    # Compliance
    kyc_verified = Column(Boolean, default=False)
    aml_flagged = Column(Boolean, default=False)
    sanctions_screened = Column(Boolean, default=False)
    
    # Status
    is_active = Column(Boolean, default=True)
    
    # Metadata
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    tenant = relationship("Tenant", back_populates="accounts")
    payments = relationship("Payment", back_populates="account")
    
    __table_args__ = (
        UniqueConstraint('tenant_id', 'account_number', name='uq_account_per_tenant'),
        Index('idx_account_tenant', 'tenant_id'),
    )

# ============= PAYMENT =============

class Payment(Base):
    """
    Payment transaction
    """
    __tablename__ = "payments"
    
    transaction_id = Column(String(255), primary_key=True, default=lambda: f"txn_{uuid.uuid4().hex[:12]}")
    tenant_id = Column(String(255), ForeignKey("tenants.tenant_id"), nullable=False)
    
    # From/To
    payer_account_id = Column(String(255), ForeignKey("accounts.account_id"), nullable=False)
    payee_name = Column(String(255), nullable=False)
    payee_account = Column(String(255), nullable=False)
    payee_routing = Column(String(9))
    payee_iban = Column(String(34))  # IBAN up to 34 chars
    payee_swift_code = Column(String(11))  # SWIFT code up to 11 chars
    payee_bank_name = Column(String(255))  # Payee bank name
    payee_country = Column(String(2), default="US")  # Country code
    payee_address = Column(Text)
    
    # Payment Details
    amount = Column(Float, nullable=False)
    currency = Column(String(3), default="USD")
    payment_type = Column(Enum(PaymentType), nullable=False)
    purpose = Column(String(500))
    invoice_numbers = Column(String(1000))  # Comma-separated
    
    # Status
    status = Column(Enum(PaymentStatus), default=PaymentStatus.CREATED)
    approval_status = Column(Enum(ApprovalStatus), default=ApprovalStatus.PENDING)
    compliance_status = Column(Enum(ComplianceStatus))
    
    # Approval Info
    approved_by = Column(String(255), ForeignKey("users.user_id"))
    approval_timestamp = Column(DateTime)
    approval_notes = Column(Text)
    
    # Routing & Settlement
    network_reference = Column(String(255))  # Bank's reference number
    payment_network = Column(String(50))  # ach_network, fedwire, fednow, swift
    settlement_date = Column(DateTime)
    effective_date = Column(DateTime)
    
    # Risk Assessment
    fraud_score = Column(Integer, default=0)  # 0-100
    risk_level = Column(String(20), default="low")  # low, medium, high
    
    # Failure
    failure_reason = Column(Text)
    retry_count = Column(Integer, default=0)
    
    # Metadata
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    tenant = relationship("Tenant", back_populates="payments")
    account = relationship("Account", back_populates="payments")
    approvals = relationship("Approval", back_populates="payment")
    status_history = relationship("PaymentStatusHistory", back_populates="payment", cascade="all, delete-orphan")

    __table_args__ = (
        Index('idx_payment_tenant_status', 'tenant_id', 'status'),
        Index('idx_payment_payer', 'payer_account_id'),
        CheckConstraint('amount > 0', name='ck_payment_amount_positive'),
    )

# ============= APPROVAL =============

class Approval(Base):
    """
    Approval for a payment
    One approval record per payment that can be approved by any user with one of the allowed roles
    """
    __tablename__ = "approvals"

    approval_id = Column(String(255), primary_key=True, default=lambda: f"apr_{uuid.uuid4().hex[:12]}")
    tenant_id = Column(String(255), ForeignKey("tenants.tenant_id"), nullable=False)
    transaction_id = Column(String(255), ForeignKey("payments.transaction_id"), nullable=False)

    # Role-based approval: which roles can approve this payment
    # NEW: JSON array of roles that can approve (e.g., ["approver", "tenant_admin", "finance_manager"])
    allowed_approver_roles = Column(JSON, nullable=False)  # List of roles that can approve

    # Legacy support: keep required_role for backward compatibility during migration
    required_role = Column(Enum(UserRole), nullable=True)  # Will be deprecated

    # Approver Info: who actually approved it (NULL until someone approves)
    approver_id = Column(String(255), ForeignKey("users.user_id"), nullable=True)  # NULL until approved

    # Approval Details
    approval_status = Column(Enum(ApprovalStatus), default=ApprovalStatus.PENDING)
    decision_notes = Column(Text)

    # Required Approvals
    approval_level = Column(Integer)  # 1=Manager, 2=Director, 3=CFO

    # Timing
    submitted_at = Column(DateTime, default=datetime.utcnow)
    approved_at = Column(DateTime)
    timeout_at = Column(DateTime)

    # Status
    is_pending = Column(Boolean, default=True)

    # Metadata
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    payment = relationship("Payment", back_populates="approvals")
    approver = relationship("User", back_populates="approvals")

    __table_args__ = (
        # Removed: UniqueConstraint('transaction_id') - now allows multiple approvals per payment
        # One approval record per ROLE per payment, enabling multi-role approval workflows
        Index('idx_approval_tenant_status', 'tenant_id', 'approval_status'),
        Index('idx_approval_transaction', 'transaction_id'),
    )

# ============= APPROVAL WORKFLOW =============

class ApprovalWorkflow(Base):
    """
    Configurable approval workflow rules per payment type and amount range
    Allows admins to define custom approval requirements for different payment scenarios
    """
    __tablename__ = "approval_workflows"

    # Primary Key
    workflow_id = Column(String(255), primary_key=True, default=lambda: f"wf_{uuid.uuid4().hex[:12]}")

    # Foreign Keys
    tenant_id = Column(String(255), ForeignKey("tenants.tenant_id"), nullable=False, index=True)

    # Rule Configuration
    payment_type = Column(String(50), nullable=False)  # "ach", "wire", "rtp", "swift", "card", "bill_pay"

    # Amount Thresholds
    min_amount = Column(Float, default=0)          # Lower bound (inclusive)
    max_amount = Column(Float, nullable=True)      # Upper bound (inclusive), NULL = unlimited

    # Approval Requirements
    requires_approval = Column(Boolean, default=True)  # Does this amount range need approval?
    auto_approve_enabled = Column(Boolean, default=False)  # Auto-approve if meets fraud/compliance?
    required_approver_roles = Column(JSON)  # ["finance_manager"] or ["finance_manager", "director"]
    approver_count = Column(Integer, default=1)  # Number of approvers needed

    # Risk-Based Rules
    auto_approve_max_fraud_score = Column(Integer, default=30)  # Auto-approve if fraud_score <= this
    require_compliance_check = Column(Boolean, default=True)    # Compliance check required?

    # Timestamps
    created_at = Column(DateTime, default=datetime.utcnow, index=True)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    created_by = Column(String(255), ForeignKey("users.user_id"))  # Admin who created rule

    # Relationships
    tenant = relationship("Tenant", back_populates="approval_workflows", foreign_keys=[tenant_id])
    creator = relationship("User", foreign_keys=[created_by])

    __table_args__ = (
        UniqueConstraint('tenant_id', 'payment_type', 'min_amount', 'max_amount',
                        name='unique_workflow_rule'),
        Index('idx_approval_workflows_tenant_type', 'tenant_id', 'payment_type'),
    )

# ============= PAYMENT STATUS HISTORY =============

class PaymentStatusHistory(Base):
    """
    Tracks status changes for payments - maintains audit trail of payment lifecycle
    """
    __tablename__ = "payment_status_history"

    # Primary Key
    history_id = Column(String(255), primary_key=True, default=lambda: f"hist_{uuid.uuid4().hex[:12]}")

    # Foreign Keys
    transaction_id = Column(String(255), ForeignKey("payments.transaction_id"), nullable=False, index=True)
    tenant_id = Column(String(255), ForeignKey("tenants.tenant_id"), nullable=False, index=True)

    # Status Information
    previous_status = Column(Enum(PaymentStatus))  # Status before change
    new_status = Column(Enum(PaymentStatus), nullable=False)  # Status after change
    reason = Column(String(500))  # Why the status changed (e.g., "Approval granted", "Compliance check passed")

    # Who made the change
    changed_by = Column(String(255), ForeignKey("users.user_id"), nullable=True)  # User who triggered change (NULL for system operations)

    # Additional context
    notes = Column(Text)  # Additional notes about the status change

    # Metadata
    created_at = Column(DateTime, default=datetime.utcnow, index=True)

    # Relationships
    payment = relationship("Payment", back_populates="status_history")
    changed_by_user = relationship("User", foreign_keys=[changed_by])

    __table_args__ = (
        Index('idx_status_history_transaction_date', 'transaction_id', 'created_at'),
        Index('idx_status_history_tenant_date', 'tenant_id', 'created_at'),
    )

# ============= VENDOR =============

class Vendor(Base):
    """
    Vendor/Supplier information
    """
    __tablename__ = "vendors"
    
    vendor_id = Column(String(255), primary_key=True, default=lambda: f"vnd_{uuid.uuid4().hex[:12]}")
    tenant_id = Column(String(255), ForeignKey("tenants.tenant_id"), nullable=False)
    
    # Vendor Info
    vendor_name = Column(String(255), nullable=False)
    vendor_type = Column(String(50))  # supplier, service_provider, contractor
    website = Column(String(255))
    
    # Payment Details
    account_number = Column(String(255))
    routing_number = Column(String(9))
    bank_name = Column(String(255))
    
    # Contact
    email = Column(String(255))
    phone = Column(String(20))
    contact_person = Column(String(255))
    
    # Address
    address = Column(Text)
    city = Column(String(100))
    state = Column(String(50))
    zip_code = Column(String(20))
    country = Column(String(2), default="US")
    
    # Compliance
    kyc_verified = Column(Boolean, default=False)
    is_whitelisted = Column(Boolean, default=False)
    aml_status = Column(String(20), default="pending")
    
    # Status
    is_active = Column(Boolean, default=True)
    
    # Metadata
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    tenant = relationship("Tenant", back_populates="vendors")
    
    __table_args__ = (
        UniqueConstraint('tenant_id', 'vendor_name', name='uq_vendor_per_tenant'),
        Index('idx_vendor_tenant', 'tenant_id'),
    )

# ============= COMPLIANCE CHECK RECORD =============

class ComplianceCheck(Base):
    """
    Record of compliance checks performed on a payment
    """
    __tablename__ = "compliance_checks"
    
    check_id = Column(String(255), primary_key=True, default=lambda: f"chk_{uuid.uuid4().hex[:12]}")
    tenant_id = Column(String(255), ForeignKey("tenants.tenant_id"), nullable=False)
    transaction_id = Column(String(255), ForeignKey("payments.transaction_id"), nullable=False)
    
    # Check Results
    kyc_status = Column(String(20))  # passed, failed, pending
    aml_status = Column(String(20))  # passed, flagged, blocked
    sanctions_status = Column(String(20))  # passed, flagged, blocked
    
    # Scores & Flags
    aml_risk_score = Column(Integer)
    fraud_score = Column(Integer)
    
    # Details
    flags = Column(Text)  # JSON array of flags
    
    # Metadata
    checked_at = Column(DateTime, default=datetime.utcnow)
    
    __table_args__ = (
        Index('idx_compliance_transaction', 'transaction_id'),
    )

# ============= AUDIT LOG =============

class AuditLog(Base):
    """
    Audit trail for compliance and security
    """
    __tablename__ = "audit_logs"
    
    log_id = Column(String(255), primary_key=True, default=lambda: f"log_{uuid.uuid4().hex[:12]}")
    tenant_id = Column(String(255), ForeignKey("tenants.tenant_id"), nullable=False)
    
    # User & Action
    user_id = Column(String(255), ForeignKey("users.user_id"))
    action = Column(String(100), nullable=False)
    resource_type = Column(String(50))  # payment, approval, user, vendor
    resource_id = Column(String(255))
    
    # Details
    description = Column(Text)
    changes = Column(Text)  # JSON of what changed
    
    # Metadata
    ip_address = Column(String(45))
    user_agent = Column(String(500))
    status = Column(String(20), default="success")
    
    # Timing
    timestamp = Column(DateTime, default=datetime.utcnow)
    
    __table_args__ = (
        Index('idx_audit_tenant_timestamp', 'tenant_id', 'timestamp'),
    )

# ============= REGISTRATION =============

class Registration(Base):
    """
    Business registration record during onboarding
    """
    __tablename__ = "registrations"

    registration_id = Column(String(255), primary_key=True, default=lambda: f"reg_{uuid.uuid4().hex[:12]}")
    tenant_id = Column(String(255), ForeignKey("tenants.tenant_id"))

    # Company Information
    company_name = Column(String(255), nullable=False)
    company_type = Column(String(100))
    website = Column(String(255))
    employee_count = Column(Integer)
    expected_monthly_volume = Column(Float)

    # Address
    address = Column(String(255))
    city = Column(String(100))
    state = Column(String(50))
    country = Column(String(100), default="US")

    # Contact Information
    contact_email = Column(String(255), nullable=False, unique=True)
    contact_phone = Column(String(20))
    contact_name = Column(String(255))

    # Registration Status
    status = Column(String(50), default="pending_plan_selection")
    # Possible statuses:
    # - pending_plan_selection
    # - pending_email_verification
    # - email_verified
    # - pending_verification
    # - account_verified
    # - kyc_submitted
    # - compliance_in_progress
    # - compliance_passed
    # - active

    # Verification
    email_verified_at = Column(DateTime)
    password_set_at = Column(DateTime)

    # Timestamps
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    __table_args__ = (
        Index('idx_registration_email', 'contact_email'),
        Index('idx_registration_tenant', 'tenant_id'),
    )

# ============= KYC SUBMISSION =============

class KYCSubmission(Base):
    """
    Know Your Customer (KYC) information submission
    """
    __tablename__ = "kyc_submissions"

    kyc_id = Column(String(255), primary_key=True, default=lambda: f"kyc_{uuid.uuid4().hex[:12]}")
    tenant_id = Column(String(255), ForeignKey("tenants.tenant_id"), nullable=False)

    # Company Legal Information
    company_legal_name = Column(String(255), nullable=False)
    tax_id = Column(String(50), nullable=False)  # EIN or equivalent
    annual_revenue = Column(Float)
    business_description = Column(Text)

    # Beneficial Owners
    beneficial_owners = Column(Text)  # JSON array of owners

    # Compliance Status
    status = Column(String(50), default="submitted")
    # Possible statuses:
    # - submitted
    # - under_review
    # - passed
    # - flagged
    # - rejected

    compliance_status = Column(String(50))  # PASSED, FLAGGED, BLOCKED, ESCALATED

    # Individual Checks
    ofac_check = Column(String(20))  # passed, flagged, failed
    sanctions_check = Column(String(20))
    aml_check = Column(String(20))
    company_check = Column(String(20))

    # Metadata
    submitted_at = Column(DateTime, default=datetime.utcnow)
    reviewed_at = Column(DateTime)
    reviewed_by = Column(String(255))  # Admin user ID

    __table_args__ = (
        Index('idx_kyc_tenant', 'tenant_id'),
        Index('idx_kyc_status', 'status'),
    )

# ============= TEAM INVITATION =============

class TeamInvitation(Base):
    """
    Team member invitation with unique token and status tracking
    """
    __tablename__ = "team_invitations"

    invitation_id = Column(String(255), primary_key=True, default=lambda: f"inv_{uuid.uuid4().hex[:12]}")
    tenant_id = Column(String(255), ForeignKey("tenants.tenant_id"), nullable=False)

    # Invitee Information
    email = Column(String(255), nullable=False)
    invited_by = Column(String(255), ForeignKey("users.user_id"), nullable=False)

    # Role for the invitee
    role = Column(Enum(UserRole), default=UserRole.VIEWER)

    # Unique invitation token
    token = Column(String(255), unique=True, nullable=False, index=True)

    # Status tracking
    status = Column(Enum(InvitationStatus), default=InvitationStatus.PENDING)

    # Acceptance tracking
    accepted_by = Column(String(255), ForeignKey("users.user_id"), nullable=True)
    accepted_at = Column(DateTime, nullable=True)

    # Token expiration
    expires_at = Column(DateTime, nullable=False)

    # Metadata
    message = Column(Text)  # Optional message from inviter
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    tenant = relationship("Tenant", back_populates="team_invitations", foreign_keys=[tenant_id])
    inviter = relationship("User", foreign_keys=[invited_by])
    acceptor = relationship("User", foreign_keys=[accepted_by])

    __table_args__ = (
        Index('idx_invitation_tenant', 'tenant_id'),
        Index('idx_invitation_email', 'email'),
        Index('idx_invitation_status', 'status'),
        UniqueConstraint('tenant_id', 'email', name='uq_invitation_per_tenant_email'),
    )

# ============= WEBHOOK EVENT =============

class WebhookEvent(Base):
    """
    Records webhook events for audit trail and idempotency
    Prevents duplicate processing of settlement confirmations
    """
    __tablename__ = "webhook_events"

    webhook_event_id = Column(String(255), primary_key=True, default=lambda: f"wh_{uuid.uuid4().hex[:12]}")

    # Event identification
    event_id = Column(String(255), unique=True, nullable=False, index=True)
    event_type = Column(String(100), nullable=False, index=True)  # ach.settlement, wire.settlement, etc.

    # Event details
    payload = Column(JSON, nullable=False)  # Full webhook payload for audit
    status = Column(String(50), default="success")  # success, failure, processing
    error_message = Column(Text, nullable=True)

    # Timing
    received_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    processed_at = Column(DateTime, nullable=True)

    # Metadata
    created_at = Column(DateTime, default=datetime.utcnow)

    __table_args__ = (
        Index('idx_webhook_event_id', 'event_id'),
        Index('idx_webhook_event_type', 'event_type'),
        Index('idx_webhook_received_at', 'received_at'),
    )


print("✓ Database models defined")
print("  - Tenant")
print("  - User (multi-role)")
print("  - Account")
print("  - Payment")
print("  - Approval")
print("  - Vendor")
print("  - ComplianceCheck")
print("  - AuditLog")
print("  - TeamInvitation (with tokens)")
print("  - WebhookEvent (settlement confirmations)")
