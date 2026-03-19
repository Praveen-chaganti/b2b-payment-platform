"""
app/services/payment_service.py
Payment business logic and processing
"""

from sqlalchemy.orm import Session
from datetime import datetime, timedelta
from typing import Dict, Optional, Tuple
import logging
import uuid

from app.db.models import Payment, PaymentStatus, PaymentType, Account, ApprovalWorkflow
from app.db.crud import PaymentCRUD, ComplianceCRUD, AccountCRUD
from app.schemas.payment import PaymentCreateRequest

logger = logging.getLogger(__name__)

# ============= Payment Service =============

class PaymentService:
    """Business logic for payment processing"""
    
    @staticmethod
    def validate_payment(
        db: Session,
        tenant_id: str,
        payment_data: PaymentCreateRequest,
        user_approval_limit: float
    ) -> Tuple[bool, Optional[str]]:
        """
        Validate payment before processing
        
        Returns: (is_valid, error_message)
        """
        # Validate account exists
        account = AccountCRUD.get_by_id(db, tenant_id, payment_data.payer_account_id)
        if not account:
            return False, "Invalid payer account"
        
        # Check account is active
        if not account.is_active:
            return False, "Payer account is inactive"
        
        # Check balance
        if account.balance < payment_data.amount:
            return False, "Insufficient balance"
        
        # Check daily limits
        if payment_data.payment_type == PaymentType.ACH:
            if account.daily_ach_used + payment_data.amount > account.daily_ach_limit:
                return False, f"Exceeds daily ACH limit of ${account.daily_ach_limit}"
        
        elif payment_data.payment_type == PaymentType.WIRE:
            if account.daily_wire_used + payment_data.amount > account.daily_wire_limit:
                return False, f"Exceeds daily Wire limit of ${account.daily_wire_limit}"
        
        elif payment_data.payment_type == PaymentType.RTP:
            if account.daily_rtp_used + payment_data.amount > account.daily_rtp_limit:
                return False, f"Exceeds daily RTP limit of ${account.daily_rtp_limit}"
        
        # Check monthly limit
        if account.monthly_used + payment_data.amount > account.monthly_limit:
            return False, f"Exceeds monthly limit of ${account.monthly_limit}"
        
        # Check user approval limit
        if payment_data.amount > user_approval_limit:
            return False, f"Amount exceeds your approval limit of ${user_approval_limit}"
        
        return True, None
    
    @staticmethod
    def create_payment(
        db: Session,
        tenant_id: str,
        payment_data: PaymentCreateRequest,
        created_by_user_id: str
    ) -> Tuple[Optional[Payment], Optional[str]]:
        """
        Create a new payment
        
        Returns: (payment, error_message)
        """
        try:
            # Create payment object
            payment_dict = {
                "payer_account_id": payment_data.payer_account_id,
                "payee_name": payment_data.payee_name,
                "payee_account": payment_data.payee_account,
                "payee_routing": payment_data.payee_routing,
                "payee_iban": payment_data.payee_iban,
                "payee_swift_code": payment_data.payee_swift_code,
                "payee_bank_name": payment_data.payee_bank_name,
                "payee_country": payment_data.payee_country,
                "amount": payment_data.amount,
                "currency": payment_data.currency,
                "payment_type": payment_data.payment_type,
                "purpose": payment_data.purpose,
                "invoice_numbers": payment_data.invoice_numbers,
                "status": PaymentStatus.PENDING,
                "fraud_score": 0,
                "risk_level": "pending"
            }
            
            # Create in database
            payment = PaymentCRUD.create(db, tenant_id, payment_dict)
            
            logger.info(
                f"Payment created: {payment.transaction_id} "
                f"Amount: ${payment.amount} Type: {payment.payment_type}"
            )
            
            return payment, None
            
        except Exception as e:
            logger.error(f"Error creating payment: {e}")
            return None, str(e)
    
    @staticmethod
    def calculate_fraud_score(
        db: Session,
        tenant_id: str,
        payment: Payment,
        recent_payments: list
    ) -> Tuple[int, str]:
        """
        Calculate fraud risk score (0-100)
        
        Factors:
        - Amount: Large amounts = higher risk
        - New vendor: First payment to vendor = higher risk
        - Velocity: Multiple payments in short time = higher risk
        - Time of day: Unusual hours = higher risk
        
        Returns: (fraud_score, risk_level)
        """
        score = 0
        
        # Factor 1: Amount anomaly
        if recent_payments:
            avg_amount = sum(p.amount for p in recent_payments) / len(recent_payments)
            if payment.amount > avg_amount * 2:
                score += 15  # 2x average = +15 points
            if payment.amount > avg_amount * 5:
                score += 20  # 5x average = +20 more points
        
        # Factor 2: New vendor (no recent payments to this vendor)
        vendor_payments = [p for p in recent_payments if p.payee_account == payment.payee_account]
        if not vendor_payments:
            score += 10  # First payment to vendor
        
        # Factor 3: Velocity check (payments within last hour)
        now = datetime.utcnow()
        last_hour = now - timedelta(hours=1)
        hour_payments = [p for p in recent_payments if p.created_at > last_hour]
        
        if len(hour_payments) > 5:
            score += 20  # More than 5 payments per hour
        elif len(hour_payments) > 3:
            score += 10  # More than 3 payments per hour
        
        # Factor 4: Time of day (after hours = risky)
        hour = datetime.utcnow().hour
        if hour < 6 or hour > 22:  # Outside 6 AM - 10 PM
            score += 15
        
        # Factor 5: Large wire transfer
        if payment.payment_type == PaymentType.WIRE and payment.amount > 500000:
            score += 20
        
        # Determine risk level
        if score >= 70:
            risk_level = "high"
        elif score >= 40:
            risk_level = "medium"
        else:
            risk_level = "low"
        
        # Cap at 100
        score = min(score, 100)
        
        logger.info(f"Fraud score calculated: {score} ({risk_level})")
        
        return score, risk_level
    
    @staticmethod
    def determine_payment_route(
        payment_type: PaymentType,
        amount: float,
        urgency: str = "standard"
    ) -> Dict[str, str]:
        """
        Determine best payment route/network
        
        Returns: dict with routing info
        """
        routes = {
            PaymentType.ACH: {
                "network": "ach_network",
                "settlement_days": "1-2",
                "fee": max(25, amount * 0.001),  # 0.1% minimum $25
                "speed": "standard"
            },
            PaymentType.WIRE: {
                "network": "fedwire",
                "settlement_days": "same-day",
                "fee": 30,
                "speed": "urgent"
            },
            PaymentType.RTP: {
                "network": "fednow",
                "settlement_days": "seconds",
                "fee": max(5, amount * 0.0005),  # 0.05% minimum $5
                "speed": "instant"
            },
            PaymentType.SWIFT: {
                "network": "swift",
                "settlement_days": "1-5",
                "fee": max(50, amount * 0.002),  # 0.2% minimum $50
                "speed": "international"
            }
        }
        
        return routes.get(payment_type, routes[PaymentType.ACH])
    
    @staticmethod
    def should_auto_approve(
        amount: float,
        auto_approval_threshold: float,
        fraud_score: int,
        compliance_status: str
    ) -> bool:
        """
        Determine if payment should be auto-approved
        
        Auto-approve if:
        - Amount below threshold
        - Fraud score < 30 (low risk)
        - Compliance passed
        """
        if amount > auto_approval_threshold:
            return False
        
        if fraud_score >= 30:
            return False
        
        if compliance_status != "passed":
            return False
        
        return True
    
    @staticmethod
    def get_approvers_needed(
        amount: float,
        user_role: str
    ) -> list:
        """
        Determine how many approvers are needed based on amount and role

        Returns: list of required approval roles
        """
        approvers = []

        if amount <= 10000:
            approvers = ["manager"]
        elif amount <= 100000:
            approvers = ["director"]
        elif amount <= 500000:
            approvers = ["director", "cfo"]
        else:
            approvers = ["cfo", "tenant_admin"]

        return approvers

    @staticmethod
    def get_approval_requirements(
        db: Session,
        tenant_id: str,
        payment_type: str,
        amount: float
    ) -> dict:
        """
        Determine approval requirements based on configured workflows

        Queries approval workflow rules to find matching rule for payment type + amount

        Returns:
            {
                "requires_approval": bool,
                "can_auto_approve": bool,
                "required_approver_roles": ["role1", "role2"],
                "approver_count": int,
                "workflow_id": str,  # For audit trail
            }
        """
        try:
            # Query workflow rules for this tenant + payment type
            workflows = (
                db.query(ApprovalWorkflow)
                .filter(
                    ApprovalWorkflow.tenant_id == tenant_id,
                    ApprovalWorkflow.payment_type == payment_type.lower()
                )
                .order_by(ApprovalWorkflow.min_amount.asc())
                .all()
            )

            # Find matching rule for this amount
            matching_rule = None
            for workflow in workflows:
                if (workflow.min_amount <= amount and
                    (workflow.max_amount is None or amount <= workflow.max_amount)):
                    matching_rule = workflow
                    break

            # If no rule found, return default (NO approval required)
            if not matching_rule:
                logger.info(
                    f"No approval workflow found for tenant {tenant_id}, "
                    f"type {payment_type}, amount ${amount}. No approval required."
                )
                return {
                    "requires_approval": False,
                    "can_auto_approve": False,
                    "required_approver_roles": [],
                    "approver_count": 0,
                    "workflow_id": None,
                }

            # Return rule requirements (deduplicate roles to prevent duplicate approvals)
            approver_roles = matching_rule.required_approver_roles or []
            unique_roles = list(set(role.upper() if isinstance(role, str) else role for role in approver_roles))

            if len(approver_roles) != len(unique_roles):
                logger.warning(
                    f"Deduplicated approver roles for workflow {matching_rule.workflow_id}: "
                    f"{approver_roles} -> {unique_roles}"
                )

            return {
                "requires_approval": matching_rule.requires_approval,
                "can_auto_approve": matching_rule.auto_approve_enabled,
                "required_approver_roles": unique_roles,
                "approver_count": matching_rule.approver_count,
                "workflow_id": matching_rule.workflow_id,
            }

        except Exception as e:
            logger.error(f"Error determining approval requirements: {e}")
            # Default to requiring approval on error
            return {
                "requires_approval": True,
                "can_auto_approve": False,
                "required_approver_roles": [],
                "approver_count": 0,
                "workflow_id": None,
            }

    @staticmethod
    def should_auto_approve_by_workflow(
        approval_reqs: dict,
        fraud_score: int,
        compliance_status: str
    ) -> bool:
        """
        Determine if payment can be auto-approved based on workflow settings and risk factors

        Args:
            approval_reqs: Dict returned from get_approval_requirements()
            fraud_score: Calculated fraud risk score (0-100)
            compliance_status: Compliance check status (passed, failed, pending)

        Returns:
            True if payment can be auto-approved, False otherwise
        """
        # Check if auto-approve is enabled for this workflow
        if not approval_reqs.get("can_auto_approve"):
            return False

        # Check fraud score against workflow threshold
        max_fraud_score = approval_reqs.get("auto_approve_max_fraud_score", 30)
        if fraud_score > max_fraud_score:
            logger.info(
                f"Auto-approve rejected: fraud_score {fraud_score} > threshold {max_fraud_score}"
            )
            return False

        # Check compliance status if required
        require_compliance = approval_reqs.get("require_compliance_check", True)
        if require_compliance and compliance_status != "passed":
            logger.info(
                f"Auto-approve rejected: compliance_status '{compliance_status}' != 'passed'"
            )
            return False

        logger.info("Auto-approve criteria met - payment approved automatically")
        return True

    @staticmethod
    def update_account_usage(
        db: Session,
        tenant_id: str,
        account_id: str,
        payment_type: PaymentType,
        amount: float
    ) -> Optional[Account]:
        """
        Update account daily/monthly usage after payment approval
        """
        try:
            account = AccountCRUD.get_by_id(db, tenant_id, account_id)
            if not account:
                return None
            
            # Update daily usage
            if payment_type == PaymentType.ACH:
                account.daily_ach_used += amount
            elif payment_type == PaymentType.WIRE:
                account.daily_wire_used += amount
            elif payment_type == PaymentType.RTP:
                account.daily_rtp_used += amount
            
            # Update monthly usage
            account.monthly_used += amount
            account.updated_at = datetime.utcnow()
            
            db.commit()
            db.refresh(account)
            
            logger.info(f"Account usage updated: {account_id}")
            return account
        except Exception as e:
            db.rollback()
            logger.error(f"Error updating account usage: {e}")
            raise
    
    @staticmethod
    def reset_daily_limits(db: Session, tenant_id: str):
        """
        Reset daily limits (should run at midnight)
        """
        try:
            # Get all active accounts for tenant
            accounts = AccountCRUD.list_by_tenant(db, tenant_id)
            
            for account in accounts:
                account.daily_ach_used = 0.0
                account.daily_wire_used = 0.0
                account.daily_rtp_used = 0.0
            
            db.commit()
            logger.info(f"Daily limits reset for tenant: {tenant_id}")
        except Exception as e:
            db.rollback()
            logger.error(f"Error resetting daily limits: {e}")
            raise

print("✓ Payment service loaded")
print("  - Payment validation")
print("  - Fraud scoring")
print("  - Payment routing")
print("  - Auto-approval logic")
print("  - Account usage tracking")
