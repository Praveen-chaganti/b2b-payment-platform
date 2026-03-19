"""
app/api/v1/endpoints/approvals.py
HTTP endpoints for approval operations
"""

from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from datetime import datetime
import logging

from app.db.database import get_db
from app.core.security import get_current_user, check_permission
from app.db.models import Approval, Payment, User, ApprovalStatus, PaymentStatus, PaymentStatusHistory
import uuid

logger = logging.getLogger(__name__)

# ============= Router =============

router = APIRouter(
    prefix="/approvals",
    tags=["Approvals"]
)

# ============= GET APPROVALS FOR CURRENT USER =============

@router.get(
    "",
    summary="Get pending approvals"
)
async def get_approvals(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    approval_status: str = Query(None, description="Filter by status: pending, approved, rejected"),
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """
    Get all approvals for the current user/tenant

    **Query Parameters:**
    - skip: Number of approvals to skip (pagination)
    - limit: Number of approvals to return (max 100)
    - approval_status: Filter by approval status (pending, approved, rejected)

    **Returns:**
    List of approvals awaiting review with payment details and risk assessment
    """

    tenant_id = current_user["tenant_id"]
    current_user_id = current_user.get("user_id")
    current_user_role = current_user.get("role", "").upper()

    logger.info(f"=== GET APPROVALS DEBUG ===")
    logger.info(f"Current user ID: {current_user_id} (type: {type(current_user_id)})")
    logger.info(f"Tenant ID: {tenant_id}")
    logger.info(f"Requested status filter: {approval_status}")

    try:
        # Build query - only show approvals that:
        # 1. Are in the current tenant
        # 2. The current user can approve (based on their role)
        # 3. The current user hasn't already approved
        query = db.query(Approval).filter(
            Approval.tenant_id == tenant_id,
            Approval.approval_status == ApprovalStatus.PENDING,  # Only pending approvals
            Approval.approver_id.is_(None)  # Not yet approved by anyone
        )

        # Filter by the current user's role - only show approvals they can approve
        # The allowed_approver_roles is a list of roles that can approve this payment
        # For now, we show pending approvals to users with relevant roles
        # This will be further refined based on the allowed_approver_roles

        # Filter by status if provided (overrides the default PENDING filter)
        if approval_status:
            try:
                # Convert string to ApprovalStatus enum (ApprovalStatus already imported at module level)
                status_enum = ApprovalStatus[approval_status.upper()]
                # Build query based on requested status
                query = db.query(Approval).filter(
                    Approval.tenant_id == tenant_id,
                    Approval.approval_status == status_enum
                )
                # For PENDING status, only show approvals not yet approved by anyone
                if status_enum == ApprovalStatus.PENDING:
                    query = query.filter(Approval.approver_id.is_(None))
                # For APPROVED/REJECTED statuses, show ones this user decided on
                elif status_enum == ApprovalStatus.APPROVED:
                    # Show approved approvals that this user approved
                    query = query.filter(Approval.approver_id == current_user_id)
                    logger.info(f"Filtered for APPROVED status with approver_id == {current_user_id}")
                elif status_enum == ApprovalStatus.REJECTED:
                    # Show rejected approvals that this user rejected
                    query = query.filter(Approval.approver_id == current_user_id)
            except KeyError:
                logger.warning(f"Invalid approval status filter: {approval_status}")
                # If invalid status, show only pending
                query = db.query(Approval).filter(
                    Approval.tenant_id == tenant_id,
                    Approval.approval_status == ApprovalStatus.PENDING,
                    Approval.approver_id.is_(None)
                )

        # For PENDING approvals, filter by user's role
        # Only show approvals that the current user can actually approve
        if not approval_status or approval_status.upper() == "PENDING":
            # Get all matching approvals first
            all_approvals = query.order_by(
                Approval.submitted_at.desc()
            ).all()

            # Filter to only approvals the user's role can approve
            filtered_approvals = []
            for approval in all_approvals:
                allowed_roles = getattr(approval, 'allowed_approver_roles', []) or []
                # Convert to uppercase for comparison
                allowed_roles_upper = [role.upper() if isinstance(role, str) else str(role).upper() for role in allowed_roles]
                # Only include if user's role is in allowed roles
                if current_user_role in allowed_roles_upper:
                    filtered_approvals.append(approval)

            # Apply pagination to filtered results
            total = len(filtered_approvals)
            approvals_data = filtered_approvals[skip:skip + limit]
        else:
            # For non-PENDING statuses, use standard pagination
            total = query.count()
            logger.info(f"Non-PENDING query returned total count: {total}")
            approvals_data = query.order_by(
                Approval.submitted_at.desc()
            ).offset(skip).limit(limit).all()
            logger.info(f"After pagination: {len(approvals_data)} items (skip={skip}, limit={limit})")

        # Transform to response format
        approvals = []
        for approval in approvals_data:
            payment = approval.payment
            approver = approval.approver if approval.approver_id else None

            # Get allowed approver roles (NEW schema with multiple roles per approval)
            allowed_roles = getattr(approval, 'allowed_approver_roles', []) or []

            # Format allowed roles for display
            if allowed_roles:
                roles_display = ", ".join([role.replace("_", " ").title() for role in allowed_roles])
                requester_text = f"Can be approved by: {roles_display}"
                department_text = f"Any {roles_display}"
            else:
                # Fallback for backward compatibility
                requester_text = "Approval required"
                department_text = "Any department"

            approval_obj = {
                "id": approval.approval_id,
                "amount": f"${payment.amount:,.2f}" if payment else "$0.00",
                "recipient": payment.payee_name if payment else "Unknown",
                "requester": approver.full_name if approver else requester_text,
                "department": (getattr(approver, 'department', None) if approver else None) or department_text,
                "purpose": payment.purpose or "Payment",
                "status": approval.approval_status.value if approval.approval_status else "pending",
                "submittedAt": approval.submitted_at.strftime("%Y-%m-%d %H:%M %p") if approval.submitted_at else "",
                "riskLevel": "low",  # Can be enhanced with actual risk scoring
                "transaction_id": payment.transaction_id if payment else "",
                "allowed_approver_roles": allowed_roles  # NEW: List of roles that can approve
            }

            if approval.approval_status == ApprovalStatus.APPROVED:
                approval_obj["approvedBy"] = approver.full_name if approver else "Manager"
                approval_obj["approvedAt"] = approval.approved_at.strftime("%Y-%m-%d %H:%M %p") if approval.approved_at else ""

            approvals.append(approval_obj)

        logger.info(f"Approvals retrieved for tenant: {tenant_id}")

        # Calculate aggregated metrics for the dashboard
        # Get pending count from the entire tenant (not just current page)
        pending_count_total = db.query(func.count(Approval.approval_id)).filter(
            Approval.tenant_id == tenant_id,
            Approval.approval_status == ApprovalStatus.PENDING,
            Approval.approver_id.is_(None)
        ).scalar() or 0

        # Get approved count from the entire tenant
        approved_count_total = db.query(func.count(Approval.approval_id)).filter(
            Approval.tenant_id == tenant_id,
            Approval.approval_status == ApprovalStatus.APPROVED,
            Approval.approver_id == current_user_id
        ).scalar() or 0

        logger.info(f"Metrics - Approved count with filter (tenant={tenant_id}, status=APPROVED, approver={current_user_id}): {approved_count_total}")

        # DEBUG: Check ALL approved approvals in the tenant (regardless of approver)
        all_approved_in_tenant = db.query(Approval).filter(
            Approval.tenant_id == tenant_id,
            Approval.approval_status == ApprovalStatus.APPROVED
        ).all()
        logger.info(f"DEBUG: Total APPROVED in tenant: {len(all_approved_in_tenant)}")
        for approval in all_approved_in_tenant[:5]:  # Log first 5
            logger.info(f"  - Approval {approval.approval_id}: approver_id={approval.approver_id} (type: {type(approval.approver_id)})")

        # Calculate total value from ALL pending approvals in the tenant (not just current page)
        # This ensures the metric shows the true total value regardless of pagination
        all_pending_approvals = db.query(Approval).filter(
            Approval.tenant_id == tenant_id,
            Approval.approval_status == ApprovalStatus.PENDING,
            Approval.approver_id.is_(None)
        ).all()

        total_value = sum(
            float(approval.payment.amount) if approval.payment and approval.payment.amount else 0.0
            for approval in all_pending_approvals
        )

        return {
            "items": approvals,
            "total": total,
            "skip": skip,
            "limit": limit,
            "has_more": (skip + limit) < total,
            # Aggregated metrics for dashboard
            "metrics": {
                "total_value": total_value,
                "pending_count": pending_count_total,
                "approved_count": approved_count_total
            }
        }

    except Exception as e:
        logger.error(f"Error retrieving approvals: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error retrieving approvals"
        )

# ============= APPROVE PAYMENT =============

@router.post(
    "/{approval_id}/approve",
    summary="Approve a payment"
)
async def approve_payment(
    approval_id: str,
    approval_data: dict,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    _: None = Depends(check_permission("approval:approve"))
):
    """
    Approve a pending payment

    **Required Permission:** approval:approve
    """

    tenant_id = current_user["tenant_id"]

    try:
        approval = db.query(Approval).filter(
            Approval.approval_id == approval_id,
            Approval.tenant_id == tenant_id
        ).first()

        if not approval:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Approval not found"
            )

        # Verify current user has one of the allowed roles for this approval
        user_role_str = current_user.get("role", "").upper()
        allowed_roles = getattr(approval, 'allowed_approver_roles', []) or []

        # Convert role strings to uppercase for comparison
        allowed_roles_upper = [role.upper() if isinstance(role, str) else str(role).upper() for role in allowed_roles]

        # Check if user's role is in the list of allowed roles
        if allowed_roles_upper and user_role_str not in allowed_roles_upper:
            logger.warning(
                f"User {current_user['user_id']} with role {user_role_str} "
                f"attempted to approve, but only these roles allowed: {allowed_roles_upper}"
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Only users with one of these roles can approve: {', '.join(allowed_roles_upper)}"
            )

        # Update approval status
        approval.approval_status = ApprovalStatus.APPROVED
        approval.approved_at = datetime.utcnow()
        approval.is_pending = False
        approval.approver_id = current_user["user_id"]  # Record who approved it

        # Check if all required approvals are now complete
        all_approvals = db.query(Approval).filter(
            Approval.transaction_id == approval.transaction_id,
            Approval.tenant_id == tenant_id
        ).all()

        all_approved = all(a.approval_status == ApprovalStatus.APPROVED for a in all_approvals)

        # Update payment status only if ALL required approvals are complete
        if approval.payment:
            previous_status = approval.payment.status
            approver_name = current_user.get('full_name', 'User')

            if all_approved:
                # All approvals done - move to processing
                approval.payment.approval_status = ApprovalStatus.APPROVED
                approval.payment.status = PaymentStatus.PROCESSING
                approval.payment.approved_by = current_user["user_id"]
                approval.payment.approval_timestamp = datetime.utcnow()

                # Create status history record for FINAL approval
                status_history = PaymentStatusHistory(
                    history_id=f"hist_{uuid.uuid4().hex[:12]}",
                    transaction_id=approval.payment.transaction_id,
                    tenant_id=approval.payment.tenant_id,
                    previous_status=previous_status,
                    new_status=PaymentStatus.PROCESSING,
                    reason="All required approvals granted",
                    changed_by=current_user["user_id"],
                    notes=f"Final approval by {approver_name} ({user_role_str})"
                )
                db.add(status_history)
                logger.info(f"All approvals complete for payment {approval.transaction_id}, moving to PROCESSING")
            else:
                # Some approvals still pending - create history entry for this approval
                # Get pending roles from allowed_approver_roles (supporting both old and new schema)
                pending_roles = []
                for a in all_approvals:
                    if a.approval_status != ApprovalStatus.APPROVED:
                        # Use allowed_approver_roles (new schema) or required_role (old schema)
                        if a.allowed_approver_roles:
                            roles = a.allowed_approver_roles if isinstance(a.allowed_approver_roles, list) else [a.allowed_approver_roles]
                            pending_roles.extend(roles)
                        elif a.required_role:
                            pending_roles.append(a.required_role.value)

                # Create intermediate status history record for this approval
                status_history = PaymentStatusHistory(
                    history_id=f"hist_{uuid.uuid4().hex[:12]}",
                    transaction_id=approval.payment.transaction_id,
                    tenant_id=approval.payment.tenant_id,
                    previous_status=previous_status,
                    new_status=PaymentStatus.AWAITING_APPROVAL,  # Stay in awaiting approval
                    reason="Approval received, awaiting additional approvals",
                    changed_by=current_user["user_id"],
                    notes=f"Approved by {approver_name} ({user_role_str}). Still awaiting approval from: {', '.join(pending_roles)}"
                )
                db.add(status_history)

                logger.info(
                    f"Approval from {user_role_str} received for {approval.transaction_id}, "
                    f"still waiting for: {', '.join(pending_roles)}"
                )

        db.commit()

        logger.info(
            f"Approval {approval_id} approved by {current_user.get('full_name', 'User')} "
            f"({user_role_str}). All approved: {all_approved}"
        )

        return {
            "status": "approved",
            "approval_id": approval_id,
            "message": f"Approval granted. {'All approvals complete.' if all_approved else 'Awaiting additional approvals.'}"
        }

    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        logger.error(f"Error approving payment: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error approving payment"
        )

# ============= REJECT PAYMENT =============

@router.post(
    "/{approval_id}/reject",
    summary="Reject a payment"
)
async def reject_payment(
    approval_id: str,
    rejection_data: dict,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    _: None = Depends(check_permission("approval:approve"))
):
    """
    Reject a pending payment

    **Required Permission:** approval:approve
    """

    tenant_id = current_user["tenant_id"]

    try:
        approval = db.query(Approval).filter(
            Approval.approval_id == approval_id,
            Approval.tenant_id == tenant_id
        ).first()

        if not approval:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Approval not found"
            )

        # Verify current user has the required role for this approval
        user_role_str = current_user.get("role", "").upper()
        # Handle both old and new database schemas
        required_role = getattr(approval, 'required_role', None)
        required_role_str = required_role.value if required_role else ""

        # Only check role if required_role exists (new schema)
        if required_role and user_role_str != required_role_str:
            logger.warning(
                f"User {current_user['user_id']} with role {user_role_str} "
                f"attempted to reject role-based approval requiring {required_role_str}"
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"You must have {required_role_str} role to reject this payment"
            )

        # Update approval status
        approval.approval_status = ApprovalStatus.REJECTED
        approval.approved_at = datetime.utcnow()
        approval.is_pending = False
        approval.approver_id = current_user["user_id"]  # Record who rejected it
        approval.decision_notes = rejection_data.get("reason", "")

        # Update payment status - rejection cancels the entire payment
        if approval.payment:
            previous_status = approval.payment.status
            approval.payment.approval_status = ApprovalStatus.REJECTED
            approval.payment.status = PaymentStatus.CANCELLED

            # Create status history record
            status_history = PaymentStatusHistory(
                history_id=f"hist_{uuid.uuid4().hex[:12]}",
                transaction_id=approval.payment.transaction_id,
                tenant_id=approval.payment.tenant_id,
                previous_status=previous_status,
                new_status=PaymentStatus.CANCELLED,
                reason="Approval rejected",
                changed_by=current_user["user_id"],
                notes=f"Payment rejected by {current_user.get('full_name', 'User')} ({user_role_str}). Reason: {rejection_data.get('reason', 'No reason provided')}"
            )
            db.add(status_history)

        db.commit()

        logger.info(f"Payment rejected: {approval.transaction_id}")

        return {
            "status": "rejected",
            "approval_id": approval_id,
            "message": "Payment rejected successfully"
        }

    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        logger.error(f"Error rejecting payment: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error rejecting payment"
        )

print("✓ Approval endpoints loaded")
print("  - GET /approvals - Get pending approvals")
print("  - POST /approvals/{id}/approve - Approve payment")
print("  - POST /approvals/{id}/reject - Reject payment")
