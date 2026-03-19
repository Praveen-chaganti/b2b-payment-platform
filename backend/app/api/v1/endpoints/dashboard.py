"""
app/api/v1/endpoints/dashboard.py
HTTP endpoints for dashboard operations
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import func
from datetime import datetime, timedelta
import logging

from app.db.database import get_db
from app.core.security import get_current_user
from app.db.models import Payment, Approval, PaymentStatus, ApprovalStatus

logger = logging.getLogger(__name__)

# ============= Router =============

router = APIRouter(
    prefix="/dashboard",
    tags=["Dashboard"]
)

# ============= GET DASHBOARD STATS =============

@router.get(
    "",
    summary="Get dashboard statistics"
)
async def get_dashboard_stats(
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """
    Get dashboard statistics for the authenticated user's tenant

    **Returns:**
    - total_payments: Total payment amount across all transactions
    - pending_approvals: Count of payments awaiting approval
    - processed_today: Total amount of payments processed today
    - failed_transactions: Count of failed transactions
    - recent_transactions: List of 5-10 most recent transactions

    **Response Format:**
    ```json
    {
      "total_payments": "$1,250,000.00",
      "pending_approvals": 3,
      "processed_today": "$45,000.00",
      "failed_transactions": 1,
      "recent_transactions": [
        {
          "id": "txn_abc123",
          "recipient": "Supplier ABC Corp",
          "amount": "$25,000.00",
          "status": "Settled",
          "date": "2024-01-15"
        }
      ]
    }
    ```
    """

    tenant_id = current_user["tenant_id"]

    try:
        # Get all payments for this tenant
        all_payments = db.query(Payment).filter(
            Payment.tenant_id == tenant_id
        ).all()

        # Calculate total payments
        total_amount = sum(p.amount for p in all_payments if p.status != PaymentStatus.CANCELLED)
        total_payments = f"${total_amount:,.2f}"

        # Count pending approvals
        pending_count = db.query(func.count(Payment.transaction_id)).filter(
            Payment.tenant_id == tenant_id,
            Payment.approval_status == ApprovalStatus.PENDING
        ).scalar() or 0

        # Calculate processed today (settled payments from last 24 hours)
        today_start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
        today_end = today_start + timedelta(days=1)

        today_settled = db.query(func.sum(Payment.amount)).filter(
            Payment.tenant_id == tenant_id,
            Payment.status == PaymentStatus.SETTLED,
            Payment.created_at >= today_start,
            Payment.created_at < today_end
        ).scalar() or 0.0

        processed_today = f"${today_settled:,.2f}"

        # Count failed transactions
        failed_count = db.query(func.count(Payment.transaction_id)).filter(
            Payment.tenant_id == tenant_id,
            Payment.status == PaymentStatus.FAILED
        ).scalar() or 0

        # Get recent transactions (last 10)
        recent = db.query(Payment).filter(
            Payment.tenant_id == tenant_id
        ).order_by(Payment.created_at.desc()).limit(10).all()

        recent_transactions = []
        for payment in recent:
            # Determine display status - map PaymentStatus enum values to display names
            status_map = {
                PaymentStatus.CREATED: "Created",
                PaymentStatus.VALIDATED: "Validated",
                PaymentStatus.COMPLIANCE_CHECK: "Compliance Check",
                PaymentStatus.FRAUD_ANALYSIS: "Fraud Analysis",
                PaymentStatus.AWAITING_APPROVAL: "Awaiting Approval",
                PaymentStatus.APPROVED: "Approved",
                PaymentStatus.PROCESSING: "Processing",
                PaymentStatus.SETTLED: "Settled",
                PaymentStatus.FAILED: "Failed",
                PaymentStatus.CANCELLED: "Cancelled",
                PaymentStatus.PENDING: "Pending"
            }
            display_status = status_map.get(payment.status, str(payment.status).replace("_", " ").title())

            recent_transactions.append({
                "id": payment.transaction_id,
                "recipient": payment.payee_name,
                "amount": f"${payment.amount:,.2f}",
                "status": display_status,
                "date": payment.created_at.strftime("%Y-%m-%d")
            })

        # Get payment trends for last 30 days
        thirty_days_ago = datetime.utcnow() - timedelta(days=30)
        daily_payments = {}

        daily_data = db.query(
            func.date(Payment.created_at).label('payment_date'),
            func.sum(Payment.amount).label('total_amount'),
            func.count(Payment.transaction_id).label('count')
        ).filter(
            Payment.tenant_id == tenant_id,
            Payment.created_at >= thirty_days_ago
        ).group_by(func.date(Payment.created_at)).order_by(func.date(Payment.created_at)).all()

        for date, amount, count in daily_data:
            daily_payments[str(date)] = {
                'amount': float(amount or 0),
                'count': int(count or 0)
            }

        # Get payment status distribution
        status_distribution = db.query(
            Payment.status,
            func.count(Payment.transaction_id).label('count'),
            func.sum(Payment.amount).label('total_amount')
        ).filter(
            Payment.tenant_id == tenant_id
        ).group_by(Payment.status).all()

        status_map = {
            PaymentStatus.CREATED: "Created",
            PaymentStatus.VALIDATED: "Validated",
            PaymentStatus.COMPLIANCE_CHECK: "Compliance Check",
            PaymentStatus.FRAUD_ANALYSIS: "Fraud Analysis",
            PaymentStatus.AWAITING_APPROVAL: "Awaiting Approval",
            PaymentStatus.APPROVED: "Approved",
            PaymentStatus.PROCESSING: "Processing",
            PaymentStatus.SETTLED: "Settled",
            PaymentStatus.FAILED: "Failed",
            PaymentStatus.CANCELLED: "Cancelled",
            PaymentStatus.PENDING: "Pending"
        }

        payment_status_data = []
        for status, count, amount in status_distribution:
            status_name = status_map.get(status, str(status).replace('_', ' ').title())
            payment_status_data.append({
                'status': status_name,
                'count': int(count or 0),
                'amount': float(amount or 0)
            })

        # Get top vendors/recipients
        top_vendors = db.query(
            Payment.payee_name,
            func.count(Payment.transaction_id).label('count'),
            func.sum(Payment.amount).label('total_amount')
        ).filter(
            Payment.tenant_id == tenant_id
        ).group_by(Payment.payee_name).order_by(func.sum(Payment.amount).desc()).limit(5).all()

        top_vendors_data = []
        for vendor, count, amount in top_vendors:
            top_vendors_data.append({
                'name': vendor,
                'count': int(count or 0),
                'amount': float(amount or 0)
            })

        logger.info(f"Dashboard stats retrieved for tenant: {tenant_id}")

        return {
            "total_payments": total_payments,
            "pending_approvals": int(pending_count),
            "processed_today": processed_today,
            "failed_transactions": int(failed_count),
            "recent_transactions": recent_transactions,
            "daily_payments": daily_payments,
            "payment_status_distribution": payment_status_data,
            "top_vendors": top_vendors_data
        }

    except Exception as e:
        logger.error(f"Error retrieving dashboard stats: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error retrieving dashboard statistics"
        )

print("✓ Dashboard endpoints loaded")
print("  - GET /dashboard - Get dashboard statistics")
