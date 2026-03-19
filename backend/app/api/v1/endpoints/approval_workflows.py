"""
app/api/v1/endpoints/approval_workflows.py
CRUD endpoints for managing approval workflows
Allows admins to configure approval rules per payment type and amount range
"""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from typing import List, Optional
import uuid

from app.db.database import get_db
from app.db.models import ApprovalWorkflow, User
from app.schemas.approval_workflow import (
    ApprovalWorkflowRequest,
    ApprovalWorkflowResponse,
    ApprovalWorkflowListResponse,
)
from app.core.security import get_current_user, check_permission

router = APIRouter(
    prefix="/approval-workflows",
    tags=["approval-workflows"],
    responses={
        401: {"description": "Not authenticated"},
        403: {"description": "Not authorized"},
    },
)


@router.get(
    "",
    response_model=ApprovalWorkflowListResponse,
    summary="List all approval workflows",
    description="Get all approval workflow rules configured for the tenant, with optional filtering by payment type",
)
async def list_approval_workflows(
    current_user: dict = Depends(get_current_user),
    _: None = Depends(check_permission("settings:view")),
    payment_type: str = Query(None, description="Filter by payment type (optional)"),
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    db: Session = Depends(get_db),
):
    """
    List all approval workflows for the current tenant

    - **payment_type**: Optional filter to show rules for specific payment type
    - **skip**: Number of records to skip (for pagination)
    - **limit**: Maximum number of records to return
    """
    tenant_id = current_user.get("tenant_id")
    if not tenant_id:
        raise HTTPException(status_code=403, detail="Tenant context not found")

    # Build query
    query = db.query(ApprovalWorkflow).filter(
        ApprovalWorkflow.tenant_id == tenant_id
    )

    # Filter by payment type if provided
    if payment_type:
        query = query.filter(
            ApprovalWorkflow.payment_type == payment_type.lower()
        )

    # Get total count before pagination
    total_count = query.count()

    # Apply pagination and sorting
    workflows = (
        query.order_by(
            ApprovalWorkflow.payment_type.asc(),
            ApprovalWorkflow.min_amount.asc(),
        )
        .offset(skip)
        .limit(limit)
        .all()
    )

    return ApprovalWorkflowListResponse(
        workflows=[ApprovalWorkflowResponse.from_orm(w) for w in workflows],
        total_count=total_count,
    )


@router.post(
    "",
    response_model=ApprovalWorkflowResponse,
    status_code=201,
    summary="Create new approval workflow",
    description="Create a new approval workflow rule for the tenant",
)
async def create_approval_workflow(
    request: ApprovalWorkflowRequest,
    current_user: dict = Depends(get_current_user),
    _: None = Depends(check_permission("settings:edit")),
    db: Session = Depends(get_db),
):
    """
    Create a new approval workflow rule

    The rule will apply to payments matching:
    - Specific payment type
    - Amount within min_amount to max_amount range

    **Validation:**
    - No overlapping rules allowed for same payment type + amount range
    - max_amount must be >= min_amount if both provided
    - approved_approver_roles must be valid role names
    """
    tenant_id = current_user.get("tenant_id")
    user_id = current_user.get("user_id")

    if not tenant_id:
        raise HTTPException(status_code=403, detail="Tenant context not found")

    # Check for overlapping rules
    existing_rules = (
        db.query(ApprovalWorkflow)
        .filter(
            ApprovalWorkflow.tenant_id == tenant_id,
            ApprovalWorkflow.payment_type == request.payment_type.lower(),
        )
        .all()
    )

    # Validate no overlapping amount ranges
    for existing_rule in existing_rules:
        # Check if new rule overlaps with existing rule
        if _rules_overlap(
            request.min_amount,
            request.max_amount,
            existing_rule.min_amount,
            existing_rule.max_amount,
        ):
            raise HTTPException(
                status_code=400,
                detail=f"Approval rule for {request.payment_type} with overlapping "
                f"amount range already exists. Please update the existing rule instead.",
            )

    # Create new workflow
    workflow = ApprovalWorkflow(
        workflow_id=f"wf_{uuid.uuid4().hex[:12]}",
        tenant_id=tenant_id,
        payment_type=request.payment_type.lower(),
        min_amount=request.min_amount,
        max_amount=request.max_amount,
        requires_approval=request.requires_approval,
        auto_approve_enabled=request.auto_approve_enabled,
        required_approver_roles=request.required_approver_roles,
        approver_count=request.approver_count,
        auto_approve_max_fraud_score=request.auto_approve_max_fraud_score,
        require_compliance_check=request.require_compliance_check,
        created_by=user_id,
    )

    try:
        db.add(workflow)
        db.commit()
        db.refresh(workflow)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=400,
            detail="Failed to create approval workflow. Ensure all values are valid.",
        )

    return ApprovalWorkflowResponse.from_orm(workflow)


@router.get(
    "/{workflow_id}",
    response_model=ApprovalWorkflowResponse,
    summary="Get approval workflow details",
    description="Get detailed information about a specific approval workflow",
)
async def get_approval_workflow(
    workflow_id: str,
    current_user: dict = Depends(get_current_user),
    _: None = Depends(check_permission("settings:view")),
    db: Session = Depends(get_db),
):
    """
    Get details of a specific approval workflow rule
    """
    tenant_id = current_user.get("tenant_id")
    if not tenant_id:
        raise HTTPException(status_code=403, detail="Tenant context not found")

    workflow = db.query(ApprovalWorkflow).filter(
        ApprovalWorkflow.workflow_id == workflow_id,
        ApprovalWorkflow.tenant_id == tenant_id,
    ).first()

    if not workflow:
        raise HTTPException(
            status_code=404,
            detail=f"Approval workflow '{workflow_id}' not found",
        )

    return ApprovalWorkflowResponse.from_orm(workflow)


@router.put(
    "/{workflow_id}",
    response_model=ApprovalWorkflowResponse,
    summary="Update approval workflow",
    description="Update an existing approval workflow rule",
)
async def update_approval_workflow(
    workflow_id: str,
    request: ApprovalWorkflowRequest,
    current_user: dict = Depends(get_current_user),
    _: None = Depends(check_permission("settings:edit")),
    db: Session = Depends(get_db),
):
    """
    Update an existing approval workflow rule

    **Note:** Changing payment_type or amount range will re-validate against other rules
    """
    tenant_id = current_user.get("tenant_id")
    if not tenant_id:
        raise HTTPException(status_code=403, detail="Tenant context not found")

    workflow = db.query(ApprovalWorkflow).filter(
        ApprovalWorkflow.workflow_id == workflow_id,
        ApprovalWorkflow.tenant_id == tenant_id,
    ).first()

    if not workflow:
        raise HTTPException(
            status_code=404,
            detail=f"Approval workflow '{workflow_id}' not found",
        )

    # If payment_type or amount range changed, validate against other rules
    if (
        workflow.payment_type != request.payment_type.lower()
        or workflow.min_amount != request.min_amount
        or workflow.max_amount != request.max_amount
    ):
        # Check for overlapping rules (excluding current rule)
        existing_rules = (
            db.query(ApprovalWorkflow)
            .filter(
                ApprovalWorkflow.tenant_id == tenant_id,
                ApprovalWorkflow.payment_type == request.payment_type.lower(),
                ApprovalWorkflow.workflow_id != workflow_id,
            )
            .all()
        )

        for existing_rule in existing_rules:
            if _rules_overlap(
                request.min_amount,
                request.max_amount,
                existing_rule.min_amount,
                existing_rule.max_amount,
            ):
                raise HTTPException(
                    status_code=400,
                    detail=f"Approval rule for {request.payment_type} with overlapping "
                    f"amount range already exists.",
                )

    # Update fields
    workflow.payment_type = request.payment_type.lower()
    workflow.min_amount = request.min_amount
    workflow.max_amount = request.max_amount
    workflow.requires_approval = request.requires_approval
    workflow.auto_approve_enabled = request.auto_approve_enabled
    workflow.required_approver_roles = request.required_approver_roles
    workflow.approver_count = request.approver_count
    workflow.auto_approve_max_fraud_score = request.auto_approve_max_fraud_score
    workflow.require_compliance_check = request.require_compliance_check

    try:
        db.commit()
        db.refresh(workflow)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=400,
            detail="Failed to update approval workflow. Ensure all values are valid.",
        )

    return ApprovalWorkflowResponse.from_orm(workflow)


@router.delete(
    "/{workflow_id}",
    status_code=204,
    summary="Delete approval workflow",
    description="Delete an approval workflow rule",
)
async def delete_approval_workflow(
    workflow_id: str,
    current_user: dict = Depends(get_current_user),
    _: None = Depends(check_permission("settings:edit")),
    db: Session = Depends(get_db),
):
    """
    Delete an approval workflow rule
    """
    tenant_id = current_user.get("tenant_id")
    if not tenant_id:
        raise HTTPException(status_code=403, detail="Tenant context not found")

    workflow = db.query(ApprovalWorkflow).filter(
        ApprovalWorkflow.workflow_id == workflow_id,
        ApprovalWorkflow.tenant_id == tenant_id,
    ).first()

    if not workflow:
        raise HTTPException(
            status_code=404,
            detail=f"Approval workflow '{workflow_id}' not found",
        )

    db.delete(workflow)
    db.commit()

    return None


# ============= HELPER FUNCTIONS =============


def _rules_overlap(
    new_min: float,
    new_max: Optional[float],
    existing_min: float,
    existing_max: Optional[float],
) -> bool:
    """
    Check if two amount ranges overlap

    Args:
        new_min: Min amount of new rule
        new_max: Max amount of new rule (None = unlimited)
        existing_min: Min amount of existing rule
        existing_max: Max amount of existing rule (None = unlimited)

    Returns:
        True if ranges overlap, False otherwise
    """
    # If new_max is None, it goes to unlimited
    new_max_check = new_max if new_max is not None else float("inf")

    # If existing_max is None, it goes to unlimited
    existing_max_check = existing_max if existing_max is not None else float("inf")

    # Check overlap: ranges overlap if new_min <= existing_max AND new_max >= existing_min
    return new_min <= existing_max_check and new_max_check >= existing_min
