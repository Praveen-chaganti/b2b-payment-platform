"""
app/schemas/payment.py
Pydantic models for payment request/response validation
"""

from pydantic import BaseModel, Field, EmailStr, validator
from typing import Optional, List
from datetime import datetime
from enum import Enum

# ============= Enums =============

class PaymentTypeEnum(str, Enum):
    ACH = "ach"
    WIRE = "wire"
    RTP = "rtp"
    SWIFT = "swift"
    CARD = "card"

class PaymentStatusEnum(str, Enum):
    CREATED = "created"
    PENDING = "pending"
    VALIDATED = "validated"
    COMPLIANCE_CHECK = "compliance_check"
    AWAITING_APPROVAL = "awaiting_approval"
    APPROVED = "approved"
    PROCESSING = "processing"
    SETTLED = "settled"
    FAILED = "failed"
    CANCELLED = "cancelled"

# ============= Payment Create Request =============

class PaymentCreateRequest(BaseModel):
    """
    Request model for creating a payment
    """
    payer_account_id: str = Field(..., description="Account ID to pay from")
    payee_name: str = Field(..., description="Recipient name", min_length=1, max_length=255)
    payee_account: str = Field(..., description="Recipient account number")
    payee_routing: Optional[str] = Field(None, description="Routing number (required for ACH)")
    payee_iban: Optional[str] = Field(None, description="IBAN (required for international)")
    payee_swift_code: Optional[str] = Field(None, description="SWIFT code (required for international)")
    payee_bank_name: Optional[str] = Field(None, description="Recipient bank name")
    payee_country: Optional[str] = Field(default="US", description="Recipient country code")

    amount: float = Field(..., gt=0, description="Payment amount in USD")
    currency: str = Field(default="USD", description="Currency code")
    payment_type: PaymentTypeEnum = Field(..., description="Type of payment")

    purpose: Optional[str] = Field(None, description="Payment purpose/description")
    invoice_numbers: Optional[str] = Field(None, description="Comma-separated invoice numbers")
    due_date: Optional[datetime] = Field(None, description="Payment due date")

    # Validation
    @validator('payee_account')
    def validate_payee_account(cls, v):
        if not v or len(v) < 6:
            raise ValueError('Account number must be at least 6 characters')
        return v

    @validator('payee_routing')
    def validate_routing(cls, v, values):
        # If ACH, routing is required
        if values.get('payment_type') == PaymentTypeEnum.ACH and not v:
            raise ValueError('Routing number required for ACH transfers')
        return v

    @validator('payee_iban')
    def validate_iban(cls, v, values):
        # If international/SWIFT, IBAN is required
        if values.get('payment_type') in [PaymentTypeEnum.SWIFT] and not v:
            raise ValueError('IBAN required for international transfers')
        return v

    @validator('payee_swift_code')
    def validate_swift(cls, v, values):
        # If international/SWIFT, SWIFT code is required
        if values.get('payment_type') in [PaymentTypeEnum.SWIFT] and not v:
            raise ValueError('SWIFT code required for international transfers')
        return v
    
    class Config:
        json_schema_extra = {
            "example": {
                "payer_account_id": "acc_123456",
                "payee_name": "Supplier ABC Corp",
                "payee_account": "9876543210",
                "payee_routing": "021000021",
                "amount": 25000.00,
                "currency": "USD",
                "payment_type": "ach",
                "purpose": "Invoice payment",
                "invoice_numbers": "INV-2024-001,INV-2024-002"
            }
        }

# ============= Payment Response =============

class PaymentResponse(BaseModel):
    """
    Response model for payment (read-only)
    """
    transaction_id: str
    tenant_id: str
    
    payer_account_id: str
    payee_name: str
    payee_account: str
    
    amount: float
    currency: str
    payment_type: PaymentTypeEnum
    
    status: PaymentStatusEnum
    approval_status: str
    
    fraud_score: int
    risk_level: str
    
    network_reference: Optional[str] = None
    settlement_date: Optional[datetime] = None
    
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True  # SQLAlchemy compatibility

# ============= Payment List Response =============

class PaymentListResponse(BaseModel):
    """
    Response for payment list with pagination
    """
    items: List[PaymentResponse]
    total: int
    skip: int
    limit: int
    has_more: bool

# ============= Approval Request =============

class ApprovalRequest(BaseModel):
    """
    Request model for payment approval/rejection
    """
    decision: str = Field(..., description="'approved' or 'rejected'")
    notes: str = Field(..., description="Approval notes", min_length=1, max_length=500)
    
    @validator('decision')
    def validate_decision(cls, v):
        if v not in ['approved', 'rejected']:
            raise ValueError("Decision must be 'approved' or 'rejected'")
        return v
    
    class Config:
        json_schema_extra = {
            "example": {
                "decision": "approved",
                "notes": "Verified with PO system. Vendor is whitelisted."
            }
        }

# ============= Approval Response =============

class ApprovalResponse(BaseModel):
    """
    Response model for approval
    """
    approval_id: str
    transaction_id: str
    approver_id: str
    
    approval_status: str
    decision_notes: str
    
    submitted_at: datetime
    approved_at: Optional[datetime] = None
    
    class Config:
        from_attributes = True

# ============= Compliance Check Response =============

class ComplianceCheckResponse(BaseModel):
    """
    Response model for compliance check results
    """
    transaction_id: str
    
    kyc_status: Optional[str] = None
    aml_status: Optional[str] = None
    sanctions_status: Optional[str] = None
    
    aml_risk_score: Optional[int] = None
    fraud_score: Optional[int] = None
    
    flags: Optional[List[str]] = None
    
    checked_at: datetime
    
    class Config:
        from_attributes = True

# ============= User Schema =============

class UserCreate(BaseModel):
    """
    Request model for user creation
    """
    email: EmailStr
    full_name: str = Field(..., min_length=1, max_length=255)
    password: str = Field(..., min_length=8, description="At least 8 characters")
    role: str = Field(default="viewer")
    department: Optional[str] = None

class UserResponse(BaseModel):
    """
    Response model for user (read-only)
    """
    user_id: str
    tenant_id: str
    email: str
    full_name: str
    role: str
    approval_limit: float
    approval_level: int
    is_active: bool
    created_at: datetime
    
    class Config:
        from_attributes = True

# ============= Vendor Schema =============

class VendorCreate(BaseModel):
    """
    Request model for vendor creation
    """
    vendor_name: str = Field(..., min_length=1, max_length=255)
    vendor_type: Optional[str] = None
    account_number: str
    routing_number: Optional[str] = None
    bank_name: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    contact_person: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    zip_code: Optional[str] = None
    country: str = Field(default="US")

class VendorResponse(BaseModel):
    """
    Response model for vendor (read-only)
    """
    vendor_id: str
    tenant_id: str
    vendor_name: str
    vendor_type: Optional[str]
    account_number: str
    kyc_verified: bool
    is_whitelisted: bool
    is_active: bool
    created_at: datetime
    
    class Config:
        from_attributes = True

# ============= Account Schema =============

class AccountCreate(BaseModel):
    """
    Request model for account creation
    """
    account_name: str = Field(..., min_length=1, max_length=255)
    account_number: str
    routing_number: Optional[str] = None
    bank_name: str
    
    daily_ach_limit: float = Field(default=100000.0)
    daily_wire_limit: float = Field(default=1000000.0)
    daily_rtp_limit: float = Field(default=50000.0)
    monthly_limit: float = Field(default=2000000.0)

class AccountResponse(BaseModel):
    """
    Response model for account (read-only)
    """
    account_id: str
    tenant_id: str
    account_name: str
    balance: float
    available_balance: float
    kyc_verified: bool
    is_active: bool
    created_at: datetime
    
    class Config:
        from_attributes = True

# ============= Login Schema =============

class LoginRequest(BaseModel):
    """
    Request model for user login
    """
    email: EmailStr
    password: str = Field(..., min_length=1)

class TokenResponse(BaseModel):
    """
    Response model for token generation
    """
    access_token: str
    refresh_token: str
    token_type: str = "bearer"

# ============= Error Response =============

class ErrorResponse(BaseModel):
    """
    Standard error response
    """
    error: str
    status_code: int
    timestamp: datetime = Field(default_factory=datetime.utcnow)
    trace_id: Optional[str] = None

# ============= Payment Update Request =============

class PaymentUpdateRequest(BaseModel):
    """
    Request model for updating a payment (partial update - only pending/awaiting_approval payments)
    """
    payee_name: Optional[str] = Field(None, description="Recipient name", min_length=1, max_length=255)
    payee_account: Optional[str] = Field(None, description="Recipient account number")
    payee_routing: Optional[str] = Field(None, description="Routing number (for ACH)")
    payee_iban: Optional[str] = Field(None, description="IBAN (for international)")
    payee_swift_code: Optional[str] = Field(None, description="SWIFT code (for international)")
    payee_bank_name: Optional[str] = Field(None, description="Recipient bank name")

    amount: Optional[float] = Field(None, gt=0, description="Payment amount in USD")
    purpose: Optional[str] = Field(None, description="Payment purpose/description")
    due_date: Optional[datetime] = Field(None, description="Payment due date")

    class Config:
        json_schema_extra = {
            "example": {
                "payee_name": "Updated Supplier Name",
                "amount": 30000.00,
                "purpose": "Updated invoice payment"
            }
        }

# ============= Pagination Parameters =============

class PaginationParams(BaseModel):
    """
    Pagination parameters
    """
    skip: int = Field(0, ge=0, description="Number of items to skip")
    limit: int = Field(100, ge=1, le=1000, description="Number of items to return")

# ============= Payment Status History =============

class PaymentStatusHistoryResponse(BaseModel):
    """
    Response model for payment status history entry
    """
    history_id: str
    transaction_id: str
    previous_status: Optional[str] = None
    new_status: str
    reason: Optional[str] = None
    changed_by: Optional[str] = None
    notes: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

# ============= Payment Detail Response (with History) =============

class PaymentDetailResponse(BaseModel):
    """
    Detailed payment response including status history
    """
    transaction_id: str
    tenant_id: str

    payer_account_id: str
    payee_name: str
    payee_account: str
    payee_routing: Optional[str] = None
    payee_iban: Optional[str] = None
    payee_swift_code: Optional[str] = None
    payee_bank_name: Optional[str] = None
    payee_country: str
    payee_address: Optional[str] = None

    amount: float
    currency: str
    payment_type: PaymentTypeEnum
    purpose: Optional[str] = None
    invoice_numbers: Optional[str] = None

    status: PaymentStatusEnum
    approval_status: str
    compliance_status: Optional[str] = None

    approved_by: Optional[str] = None
    approval_timestamp: Optional[datetime] = None
    approval_notes: Optional[str] = None

    fraud_score: int
    risk_level: str

    network_reference: Optional[str] = None
    settlement_date: Optional[datetime] = None
    effective_date: Optional[datetime] = None

    failure_reason: Optional[str] = None
    retry_count: int

    created_at: datetime
    updated_at: datetime

    # Status history
    status_history: List[PaymentStatusHistoryResponse] = []

    class Config:
        from_attributes = True

print("✓ Pydantic schemas loaded")
print("  - Payment schemas (create, response, list)")
print("  - Approval schemas")
print("  - Compliance schemas")
print("  - User schemas")
print("  - Vendor schemas")
print("  - Account schemas")
print("  - Token schemas")
