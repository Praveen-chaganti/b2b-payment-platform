"""
app/api/v1/endpoints/payments.py
HTTP endpoints for payment operations
"""

from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from typing import List
import logging
import uuid
from datetime import datetime, timedelta

from app.db.database import get_db
from app.core.security import get_current_user, check_permission
from app.schemas.payment import (
    PaymentCreateRequest, PaymentUpdateRequest, PaymentResponse, PaymentListResponse,
    ComplianceCheckResponse, ErrorResponse, PaymentDetailResponse
)
from app.db.crud import PaymentCRUD, AccountCRUD
from app.db.models import Account, Approval, User, UserRole, PaymentStatusHistory, Payment, PaymentStatus, ApprovalStatus
from app.services.payment_service import PaymentService

logger = logging.getLogger(__name__)

# ============= Router =============

router = APIRouter(
    prefix="/payments",
    tags=["Payments"]
)

# ============= LIST ACCOUNTS =============

@router.get(
    "/accounts",
    summary="List available accounts"
)
async def list_accounts(
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """
    List all available accounts for the current user's tenant

    **Returns:** List of account objects with balances and limits
    """

    tenant_id = current_user["tenant_id"]

    try:
        # Get all active accounts for tenant
        accounts = db.query(Account).filter(
            Account.tenant_id == tenant_id,
            Account.is_active == True
        ).all()

        if not accounts:
            logger.warning(f"No accounts found for tenant: {tenant_id}")
            return {
                "accounts": [],
                "message": "No accounts found. Please add a bank account in Settings."
            }

        # Format response
        account_list = [
            {
                "account_id": acc.account_id,
                "account_name": acc.account_name,
                "account_number": f"...{acc.account_number[-4:]}" if len(acc.account_number) > 4 else acc.account_number,
                "balance": acc.balance,
                "available_balance": acc.available_balance,
                "daily_ach_limit": acc.daily_ach_limit,
                "daily_wire_limit": acc.daily_wire_limit,
                "daily_rtp_limit": acc.daily_rtp_limit,
                "monthly_limit": acc.monthly_limit,
                "daily_ach_used": acc.daily_ach_used,
                "daily_wire_used": acc.daily_wire_used,
                "daily_rtp_used": acc.daily_rtp_used,
                "monthly_used": acc.monthly_used,
                "is_active": acc.is_active
            }
            for acc in accounts
        ]

        logger.info(f"Listed {len(account_list)} accounts for tenant: {tenant_id}")

        return {
            "accounts": account_list,
            "count": len(account_list)
        }

    except Exception as e:
        logger.error(f"Error listing accounts: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error retrieving accounts"
        )

# ============= CREATE PAYMENT =============

@router.post(
    "",
    response_model=PaymentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new payment"
)
async def create_payment(
    payment_data: PaymentCreateRequest,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    _: None = Depends(check_permission("payment:create"))
):
    """
    Create a new payment
    
    **Required Permission:** payment:create
    
    **Request:**
    ```json
    {
      "payer_account_id": "acc_123456",
      "payee_name": "Supplier ABC Corp",
      "payee_account": "9876543210",
      "payee_routing": "021000021",
      "amount": 25000.00,
      "currency": "USD",
      "payment_type": "ach",
      "purpose": "Invoice payment",
      "invoice_numbers": "INV-2024-001"
    }
    ```
    
    **Response:** Payment object with transaction_id
    """
    
    tenant_id = current_user["tenant_id"]
    user_approval_limit = current_user["approval_limit"]
    
    logger.info(
        f"Creating payment - User: {current_user['user_id']}, "
        f"Amount: ${payment_data.amount}, Type: {payment_data.payment_type}"
    )
    
    try:
        # Validate payment
        is_valid, error_msg = PaymentService.validate_payment(
            db, tenant_id, payment_data, user_approval_limit
        )
        
        if not is_valid:
            logger.warning(f"Payment validation failed: {error_msg}")
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=error_msg
            )
        
        # Create payment
        payment, error = PaymentService.create_payment(
            db, tenant_id, payment_data, current_user["user_id"]
        )

        if error:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to create payment: {error}"
            )

        # Create initial status history entry
        initial_history = PaymentStatusHistory(
            history_id=f"hist_{uuid.uuid4().hex[:12]}",
            transaction_id=payment.transaction_id,
            tenant_id=tenant_id,
            previous_status=None,
            new_status=PaymentStatus.CREATED,
            reason="Payment created",
            changed_by=current_user["user_id"],
            notes="Payment initiated by user"
        )
        db.add(initial_history)
        db.commit()

        # Get approval requirements from configured workflows
        approval_reqs = PaymentService.get_approval_requirements(
            db, tenant_id, payment_data.payment_type, payment_data.amount
        )

        logger.info(f"Approval requirements: {approval_reqs}")

        # Check if payment requires approval
        if approval_reqs.get("requires_approval"):
            # Update payment status to awaiting approval
            previous_status = payment.status
            payment.status = PaymentStatus.AWAITING_APPROVAL
            db.commit()
            db.refresh(payment)

            # Create status history for awaiting approval
            awaiting_history = PaymentStatusHistory(
                history_id=f"hist_{uuid.uuid4().hex[:12]}",
                transaction_id=payment.transaction_id,
                tenant_id=tenant_id,
                previous_status=previous_status,
                new_status=PaymentStatus.AWAITING_APPROVAL,
                reason="Approval required per workflow rules",
                changed_by=current_user["user_id"],
                notes=f"Payment amount ${payment_data.amount} requires approval from: {', '.join(approval_reqs.get('required_approver_roles', []))}"
            )
            db.add(awaiting_history)
            db.commit()

            # Create ONE approval record PER REQUIRED ROLE
            # Each role must approve independently for the payment to proceed
            required_roles = approval_reqs.get("required_approver_roles", [])
            if required_roles:
                try:
                    # Deduplicate roles to prevent duplicates
                    unique_roles = list(set(role.upper() if isinstance(role, str) else role for role in required_roles))

                    logger.info(f"Processing approval roles: {required_roles} -> Deduplicated: {unique_roles}")

                    # Create ONE approval record per required role
                    # Each role must approve independently
                    approval_count = 0
                    for role in unique_roles:
                        try:
                            approval = Approval(
                                approval_id=f"apr_{uuid.uuid4().hex[:12]}",
                                tenant_id=tenant_id,
                                transaction_id=payment.transaction_id,
                                allowed_approver_roles=[role],  # Only THIS role can approve this record
                                approver_id=None,  # Will be set when someone approves
                                approval_status=ApprovalStatus.PENDING,
                                is_pending=True,
                                timeout_at=datetime.utcnow() + timedelta(days=7)  # 7 day approval window
                            )

                            db.add(approval)
                            approval_count += 1

                        except Exception as approval_error:
                            logger.error(f"Error creating approval for role {role} on payment {payment.transaction_id}: {approval_error}", exc_info=True)
                            # Continue with other roles even if one fails

                    # Commit all approval records at once
                    if approval_count > 0:
                        db.commit()
                        logger.info(
                            f"Created {approval_count} approval records for payment {payment.transaction_id}. "
                            f"Requires approval from: {unique_roles}"
                        )
                    else:
                        logger.warning(f"No approval records created for payment {payment.transaction_id}")

                except Exception as e:
                    logger.error(f"Error processing approval records: {e}")
                    db.rollback()
                    # Log error but don't fail the entire payment creation

            logger.info(
                f"Payment {payment.transaction_id} requires approval from: {required_roles}"
            )
        else:
            # No approval required - move payment to PROCESSING state (ready for settlement)
            previous_status = payment.status
            payment.status = PaymentStatus.PROCESSING
            db.commit()
            db.refresh(payment)

            # Create status history entry
            auto_approve_history = PaymentStatusHistory(
                history_id=f"hist_{uuid.uuid4().hex[:12]}",
                transaction_id=payment.transaction_id,
                tenant_id=tenant_id,
                previous_status=previous_status,
                new_status=PaymentStatus.PROCESSING,
                reason="No approval required per workflow rules",
                changed_by=current_user["user_id"],
                notes=f"Payment amount ${payment_data.amount} moved to processing (no approval required)"
            )
            db.add(auto_approve_history)
            db.commit()

            logger.info(f"Payment {payment.transaction_id} moved to PROCESSING state (no approval required)")

        logger.info(f"Payment created successfully: {payment.transaction_id}")

        return PaymentResponse.from_orm(payment)
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error creating payment: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error"
        )

# ============= UPDATE PAYMENT =============

@router.put(
    "/{transaction_id}",
    response_model=PaymentResponse,
    summary="Update a pending payment"
)
async def update_payment(
    transaction_id: str,
    payment_data: PaymentUpdateRequest,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    _: None = Depends(check_permission("payment:edit"))
):
    """
    Update a pending or awaiting approval payment

    **Required Permission:** payment:edit

    **Note:** Only payments with status 'pending' or 'awaiting_approval' can be edited

    **Path Parameters:**
    - transaction_id: Payment transaction ID

    **Request:**
    ```json
    {
      "payee_name": "Updated Supplier Name",
      "amount": 30000.00,
      "purpose": "Updated invoice payment"
    }
    ```

    **Response:** Updated payment object
    """

    tenant_id = current_user["tenant_id"]

    logger.info(f"Updating payment - Transaction: {transaction_id}, User: {current_user['user_id']}")

    try:
        # Get existing payment
        payment = PaymentCRUD.get_by_id(db, tenant_id, transaction_id)

        if not payment:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Payment not found"
            )

        # Only allow editing pending or awaiting approval payments
        if payment.status not in ["pending", "awaiting_approval"]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cannot edit payment with status: {payment.status}. Only pending or awaiting approval payments can be edited."
            )

        # Update only provided fields
        if payment_data.payee_name:
            payment.payee_name = payment_data.payee_name
        if payment_data.payee_account:
            payment.payee_account = payment_data.payee_account
        if payment_data.payee_routing:
            payment.payee_routing = payment_data.payee_routing
        if payment_data.payee_iban:
            payment.payee_iban = payment_data.payee_iban
        if payment_data.payee_swift_code:
            payment.payee_swift_code = payment_data.payee_swift_code
        if payment_data.payee_bank_name:
            payment.payee_bank_name = payment_data.payee_bank_name
        if payment_data.amount:
            # Validate new amount doesn't exceed account balance
            if payment.account:
                account_balance = payment.account.available_balance
                if payment_data.amount > account_balance:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=f"Insufficient balance. Available: ${account_balance:,.2f}, Requested: ${payment_data.amount:,.2f}"
                    )
            payment.amount = payment_data.amount
        if payment_data.purpose:
            payment.purpose = payment_data.purpose
        if payment_data.due_date:
            payment.due_date = payment_data.due_date

        # Mark as updated
        from datetime import datetime
        payment.updated_at = datetime.utcnow()

        db.commit()
        db.refresh(payment)

        logger.info(f"Payment updated successfully: {transaction_id}")

        return PaymentResponse.from_orm(payment)

    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        logger.error(f"Error updating payment: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error updating payment"
        )

# ============= GET PAYMENT =============

@router.get(
    "/{transaction_id}",
    response_model=PaymentResponse,
    summary="Get payment details"
)
async def get_payment(
    transaction_id: str,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    _: None = Depends(check_permission("payment:view"))
):
    """
    Get details of a specific payment
    
    **Required Permission:** payment:view
    
    **Path Parameters:**
    - transaction_id: Payment transaction ID
    
    **Response:** Payment object
    """
    
    tenant_id = current_user["tenant_id"]
    
    payment = PaymentCRUD.get_by_id(db, tenant_id, transaction_id)
    
    if not payment:
        logger.warning(f"Payment not found: {transaction_id}")
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payment not found"
        )
    
    return PaymentResponse.from_orm(payment)

# ============= GET PAYMENT DETAILS WITH STATUS HISTORY =============

@router.get(
    "/{transaction_id}/details",
    summary="Get payment details with status history"
)
async def get_payment_details(
    transaction_id: str,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    _: None = Depends(check_permission("payment:view"))
):
    """
    Get detailed payment information including complete status history

    **Required Permission:** payment:view

    **Path Parameters:**
    - transaction_id: Payment transaction ID

    **Response:** Payment object with status history timeline
    """

    tenant_id = current_user["tenant_id"]

    try:
        payment = db.query(Payment).filter(
            Payment.transaction_id == transaction_id,
            Payment.tenant_id == tenant_id
        ).first()

        if not payment:
            logger.warning(f"Payment not found: {transaction_id}")
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Payment not found"
            )

        # Get status history ordered by date
        status_history = db.query(PaymentStatusHistory).filter(
            PaymentStatusHistory.transaction_id == transaction_id,
            PaymentStatusHistory.tenant_id == tenant_id
        ).order_by(PaymentStatusHistory.created_at.asc()).all()

        # Build response
        payment_dict = {
            "transaction_id": payment.transaction_id,
            "tenant_id": payment.tenant_id,
            "payer_account_id": payment.payer_account_id,
            "payee_name": payment.payee_name,
            "payee_account": payment.payee_account,
            "payee_routing": payment.payee_routing,
            "payee_iban": payment.payee_iban,
            "payee_swift_code": payment.payee_swift_code,
            "payee_bank_name": payment.payee_bank_name,
            "payee_country": payment.payee_country,
            "payee_address": payment.payee_address,
            "amount": payment.amount,
            "currency": payment.currency,
            "payment_type": payment.payment_type.value if payment.payment_type else None,
            "purpose": payment.purpose,
            "invoice_numbers": payment.invoice_numbers,
            "status": payment.status.value if payment.status else None,
            "approval_status": payment.approval_status.value if payment.approval_status else None,
            "compliance_status": payment.compliance_status.value if payment.compliance_status else None,
            "approved_by": payment.approved_by,
            "approval_timestamp": payment.approval_timestamp,
            "approval_notes": payment.approval_notes,
            "fraud_score": payment.fraud_score,
            "risk_level": payment.risk_level,
            "network_reference": payment.network_reference,
            "settlement_date": payment.settlement_date,
            "effective_date": payment.effective_date,
            "failure_reason": payment.failure_reason,
            "retry_count": payment.retry_count,
            "created_at": payment.created_at,
            "updated_at": payment.updated_at,
            "status_history": [
                {
                    "history_id": h.history_id,
                    "transaction_id": h.transaction_id,
                    "previous_status": h.previous_status.value if h.previous_status else None,
                    "new_status": h.new_status.value if h.new_status else None,
                    "reason": h.reason,
                    "changed_by": h.changed_by,
                    "notes": h.notes,
                    "created_at": h.created_at
                }
                for h in status_history
            ]
        }

        logger.info(f"Payment details retrieved: {transaction_id}")
        return payment_dict

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error retrieving payment details: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error retrieving payment details"
        )

# ============= LIST PAYMENTS =============

@router.get(
    "",
    response_model=PaymentListResponse,
    summary="List payments"
)
async def list_payments(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    payment_status: str = Query(None, description="Filter by status"),
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    _: None = Depends(check_permission("payment:view"))
):
    """
    List payments for the current tenant

    **Required Permission:** payment:view

    **Query Parameters:**
    - skip: Number of payments to skip (pagination)
    - limit: Number of payments to return (max 100)
    - payment_status: Filter by payment status (optional)

    **Response:** List of payments with pagination info
    """

    tenant_id = current_user["tenant_id"]

    try:
        payments, total = PaymentCRUD.list_by_tenant(
            db, tenant_id, skip=skip, limit=limit, status=payment_status
        )
        
        return PaymentListResponse(
            items=[PaymentResponse.from_orm(p) for p in payments],
            total=total,
            skip=skip,
            limit=limit,
            has_more=(skip + limit) < total
        )
        
    except Exception as e:
        logger.error(f"Error listing payments: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error retrieving payments"
        )

# ============= CANCEL PAYMENT =============

@router.delete(
    "/{transaction_id}",
    summary="Cancel a payment"
)
async def cancel_payment(
    transaction_id: str,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    _: None = Depends(check_permission("payment:cancel"))
):
    """
    Cancel a pending payment
    
    **Required Permission:** payment:cancel
    
    **Path Parameters:**
    - transaction_id: Payment transaction ID
    
    **Response:** Cancellation confirmation
    """
    
    tenant_id = current_user["tenant_id"]
    
    try:
        payment = PaymentCRUD.get_by_id(db, tenant_id, transaction_id)

        if not payment:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Payment not found"
            )

        # Can only cancel pending payments
        if payment.status not in ["pending", "awaiting_approval"]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cannot cancel payment with status: {payment.status}"
            )

        # Store previous status for history
        previous_status = payment.status

        # Cancel payment
        updated_payment = PaymentCRUD.update_status(
            db, tenant_id, transaction_id, "cancelled"
        )

        # Create status history record
        status_history = PaymentStatusHistory(
            history_id=f"hist_{uuid.uuid4().hex[:12]}",
            transaction_id=transaction_id,
            tenant_id=tenant_id,
            previous_status=previous_status,
            new_status=PaymentStatus.CANCELLED,
            reason="Payment cancelled by user",
            changed_by=current_user["user_id"],
            notes=f"Payment cancelled by {current_user.get('full_name', 'User')}"
        )
        db.add(status_history)
        db.commit()

        logger.info(f"Payment cancelled: {transaction_id}")

        return {
            "status": "cancelled",
            "transaction_id": transaction_id,
            "message": "Payment has been cancelled"
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error cancelling payment: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error cancelling payment"
        )

# ============= GET APPROVAL REQUIREMENTS =============

@router.get(
    "/approval-requirements/preview",
    summary="Preview approval requirements for a payment",
    description="Check what approvals would be required for a hypothetical payment (before creating)"
)
async def get_approval_requirements_preview(
    payment_type: str = Query(..., description="Payment type: ach, wire, rtp, swift, card, bill_pay"),
    amount: float = Query(..., gt=0, description="Payment amount in USD"),
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    _: None = Depends(check_permission("payment:view"))
):
    """
    Preview the approval requirements for a hypothetical payment

    This endpoint helps users understand what approvals will be needed
    before actually creating a payment.

    **Query Parameters:**
    - payment_type: Type of payment (ach, wire, rtp, swift, card, bill_pay)
    - amount: Payment amount in USD

    **Returns:** Approval requirements object showing:
    - Whether approval is required
    - Whether auto-approval is possible
    - Which roles can approve
    - Number of approvers needed
    """
    tenant_id = current_user["tenant_id"]

    try:
        # Get approval requirements from configured workflows
        approval_reqs = PaymentService.get_approval_requirements(
            db, tenant_id, payment_type, amount
        )

        # Add estimated approval time
        if approval_reqs["requires_approval"]:
            approval_reqs["estimated_approval_time_hours"] = 24
        else:
            approval_reqs["estimated_approval_time_hours"] = 0

        logger.info(
            f"Approval requirements preview - Payment Type: {payment_type}, "
            f"Amount: ${amount}, Requires Approval: {approval_reqs['requires_approval']}"
        )

        return {
            "payment_type": payment_type.lower(),
            "amount": amount,
            **approval_reqs
        }

    except Exception as e:
        logger.error(f"Error getting approval requirements: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error determining approval requirements"
        )

# ============= GET COMPLIANCE STATUS =============

@router.get(
    "/{transaction_id}/compliance",
    response_model=ComplianceCheckResponse,
    summary="Get compliance check results"
)
async def get_compliance_status(
    transaction_id: str,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    _: None = Depends(check_permission("payment:view"))
):
    """
    Get compliance check results for a payment
    
    **Required Permission:** payment:view
    
    **Path Parameters:**
    - transaction_id: Payment transaction ID
    
    **Response:** Compliance check details
    """
    
    tenant_id = current_user["tenant_id"]
    
    try:
        from app.db.crud import ComplianceCRUD
        
        payment = PaymentCRUD.get_by_id(db, tenant_id, transaction_id)
        if not payment:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Payment not found"
            )
        
        compliance = ComplianceCRUD.get_by_transaction(db, tenant_id, transaction_id)
        
        if not compliance:
            return {
                "transaction_id": transaction_id,
                "kyc_status": "pending",
                "aml_status": "pending",
                "sanctions_status": "pending",
                "checked_at": None
            }
        
        return ComplianceCheckResponse.from_orm(compliance)
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting compliance status: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error retrieving compliance information"
        )

# ============= HEALTH CHECK =============

@router.get(
    "/health/ping",
    summary="Payment service health check"
)
async def payment_health_check():
    """
    Simple health check for payment service
    
    **Response:** Service status
    """
    return {
        "status": "healthy",
        "service": "payment_service",
        "timestamp": "2024-01-01T00:00:00Z"
    }

print("✓ Payment endpoints loaded")
print("  - POST /payments - Create payment")
print("  - PUT /payments/{id} - Update payment")
print("  - GET /payments - List payments")
print("  - GET /payments/{id} - Get payment")
print("  - DELETE /payments/{id} - Cancel payment")
print("  - GET /payments/{id}/compliance - Get compliance status")
