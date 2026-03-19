"""
app/schemas/approval_workflow.py
Pydantic schemas for approval workflow configuration and management
"""

from pydantic import BaseModel, Field, validator
from typing import List, Optional
from datetime import datetime


class ApprovalWorkflowRequest(BaseModel):
    """
    Request schema for creating or updating approval workflows
    Defines approval requirements for a specific payment type and amount range
    """
    payment_type: str = Field(
        ...,
        description="Payment type: ach, wire, rtp, swift, card, bill_pay"
    )

    min_amount: float = Field(
        default=0,
        ge=0,
        description="Minimum amount for this rule (inclusive)"
    )

    max_amount: Optional[float] = Field(
        default=None,
        ge=0,
        description="Maximum amount for this rule (inclusive), NULL means unlimited"
    )

    requires_approval: bool = Field(
        default=True,
        description="Whether payments in this range require approval"
    )

    auto_approve_enabled: bool = Field(
        default=False,
        description="Whether payments can be auto-approved if they meet risk criteria"
    )

    required_approver_roles: List[str] = Field(
        default_factory=list,
        description="List of required approver roles (e.g., ['finance_manager', 'director'])"
    )

    approver_count: int = Field(
        default=1,
        ge=1,
        description="Number of approvers required (1, 2, etc.)"
    )

    auto_approve_max_fraud_score: int = Field(
        default=30,
        ge=0,
        le=100,
        description="Max fraud score allowed for auto-approval (0-100)"
    )

    require_compliance_check: bool = Field(
        default=True,
        description="Whether compliance check is required for this range"
    )

    @validator('payment_type')
    def validate_payment_type(cls, v):
        """Validate payment type is one of the allowed values"""
        valid_types = ['ach', 'wire', 'rtp', 'swift', 'card', 'bill_pay']
        if v.lower() not in valid_types:
            raise ValueError(
                f"payment_type must be one of {valid_types}, got {v}"
            )
        return v.lower()

    @validator('max_amount')
    def validate_amount_range(cls, v, values):
        """Ensure max_amount is greater than min_amount if both are set"""
        if v is not None and 'min_amount' in values:
            min_amount = values['min_amount']
            if v < min_amount:
                raise ValueError(
                    f"max_amount ({v}) must be greater than or equal to min_amount ({min_amount})"
                )
        return v

    @validator('required_approver_roles')
    def validate_approver_roles(cls, v):
        """Validate that approver roles are valid"""
        valid_roles = [
            'tenant_admin', 'finance_manager', 'approver', 'director',
            'accountant', 'viewer', 'cfo', 'auditor', 'vendor_manager', 'api_user'
        ]
        invalid_roles = set(v) - set(valid_roles)
        if invalid_roles:
            raise ValueError(
                f"Invalid approver roles: {invalid_roles}. "
                f"Valid roles are: {valid_roles}"
            )
        return [role.lower() for role in v]


class ApprovalWorkflowResponse(BaseModel):
    """
    Response schema for approval workflow objects
    Includes all configuration and metadata
    """
    workflow_id: str = Field(..., description="Unique workflow ID")
    tenant_id: str = Field(..., description="Tenant ID this workflow belongs to")

    payment_type: str = Field(..., description="Payment type this rule applies to")
    min_amount: float = Field(..., description="Minimum amount (inclusive)")
    max_amount: Optional[float] = Field(..., description="Maximum amount (inclusive)")

    requires_approval: bool = Field(..., description="Whether approval is required")
    auto_approve_enabled: bool = Field(..., description="Whether auto-approval is enabled")
    required_approver_roles: List[str] = Field(..., description="List of required approver roles")
    approver_count: int = Field(..., description="Number of approvers needed")

    auto_approve_max_fraud_score: int = Field(..., description="Max fraud score for auto-approval")
    require_compliance_check: bool = Field(..., description="Whether compliance check is required")

    created_by: Optional[str] = Field(..., description="User ID who created this workflow")
    created_at: datetime = Field(..., description="Timestamp when workflow was created")
    updated_at: datetime = Field(..., description="Timestamp when workflow was last updated")

    class Config:
        """Pydantic config for SQLAlchemy compatibility"""
        from_attributes = True


class ApprovalWorkflowListResponse(BaseModel):
    """
    Response schema for listing approval workflows
    """
    workflows: List[ApprovalWorkflowResponse] = Field(
        default_factory=list,
        description="List of approval workflow configurations"
    )
    total_count: int = Field(
        ...,
        description="Total number of workflows"
    )

    class Config:
        from_attributes = True


class ApprovalRequirements(BaseModel):
    """
    Response schema for approval requirement check
    Used when creating payments to show what approvals will be needed
    """
    requires_approval: bool = Field(
        ...,
        description="Whether this payment requires approval"
    )
    can_auto_approve: bool = Field(
        ...,
        description="Whether this payment can be auto-approved based on risk factors"
    )
    required_approver_roles: List[str] = Field(
        ...,
        description="List of roles that can approve this payment"
    )
    approver_count: int = Field(
        ...,
        description="Number of approvers needed"
    )
    workflow_id: Optional[str] = Field(
        ...,
        description="Workflow rule ID that applies to this payment"
    )
    estimated_approval_time_hours: Optional[int] = Field(
        default=24,
        description="Estimated time in hours for approval"
    )

    class Config:
        from_attributes = True
