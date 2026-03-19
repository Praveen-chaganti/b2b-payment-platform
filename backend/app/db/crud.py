"""
app/db/crud.py
Database operations (Create, Read, Update, Delete)
Multi-tenant safe operations
"""

from sqlalchemy.orm import Session
from sqlalchemy import desc
from datetime import datetime
from typing import List, Optional
import logging

from app.db.models import (
    Payment, Approval, Vendor, User, Account, 
    Tenant, ComplianceCheck, AuditLog
)
from app.core.security import hash_password, verify_password

logger = logging.getLogger(__name__)

# ============= PAYMENT CRUD =============

class PaymentCRUD:
    """Database operations for payments"""
    
    @staticmethod
    def create(db: Session, tenant_id: str, payment_data: dict) -> Payment:
        """
        Create a new payment
        """
        try:
            payment = Payment(
                tenant_id=tenant_id,
                **payment_data
            )
            db.add(payment)
            db.commit()
            db.refresh(payment)
            logger.info(f"Payment created: {payment.transaction_id}")
            return payment
        except Exception as e:
            db.rollback()
            logger.error(f"Error creating payment: {e}")
            raise
    
    @staticmethod
    def get_by_id(db: Session, tenant_id: str, transaction_id: str) -> Optional[Payment]:
        """
        Get payment by ID (tenant-isolated)
        """
        return db.query(Payment).filter(
            Payment.tenant_id == tenant_id,
            Payment.transaction_id == transaction_id
        ).first()
    
    @staticmethod
    def list_by_tenant(
        db: Session, 
        tenant_id: str, 
        skip: int = 0, 
        limit: int = 50,
        status: Optional[str] = None
    ) -> tuple:
        """
        List payments for a tenant with pagination
        
        Returns: (payments, total_count)
        """
        query = db.query(Payment).filter(Payment.tenant_id == tenant_id)
        
        if status:
            query = query.filter(Payment.status == status)
        
        total = query.count()
        payments = query.order_by(desc(Payment.created_at)).offset(skip).limit(limit).all()
        
        return payments, total
    
    @staticmethod
    def update_status(
        db: Session, 
        tenant_id: str, 
        transaction_id: str, 
        status: str
    ) -> Optional[Payment]:
        """
        Update payment status
        """
        try:
            payment = PaymentCRUD.get_by_id(db, tenant_id, transaction_id)
            if not payment:
                return None
            
            payment.status = status
            payment.updated_at = datetime.utcnow()
            db.commit()
            db.refresh(payment)
            
            logger.info(f"Payment {transaction_id} status updated to {status}")
            return payment
        except Exception as e:
            db.rollback()
            logger.error(f"Error updating payment status: {e}")
            raise
    
    @staticmethod
    def update_fraud_score(
        db: Session,
        tenant_id: str,
        transaction_id: str,
        fraud_score: int,
        risk_level: str
    ) -> Optional[Payment]:
        """
        Update fraud score and risk level
        """
        try:
            payment = PaymentCRUD.get_by_id(db, tenant_id, transaction_id)
            if not payment:
                return None
            
            payment.fraud_score = fraud_score
            payment.risk_level = risk_level
            db.commit()
            db.refresh(payment)
            
            logger.info(f"Fraud score updated for {transaction_id}: {fraud_score}")
            return payment
        except Exception as e:
            db.rollback()
            logger.error(f"Error updating fraud score: {e}")
            raise

# ============= APPROVAL CRUD =============

class ApprovalCRUD:
    """Database operations for approvals"""
    
    @staticmethod
    def create(db: Session, tenant_id: str, approval_data: dict) -> Approval:
        """
        Create a new approval request
        """
        try:
            approval = Approval(
                tenant_id=tenant_id,
                **approval_data
            )
            db.add(approval)
            db.commit()
            db.refresh(approval)
            logger.info(f"Approval created: {approval.approval_id}")
            return approval
        except Exception as e:
            db.rollback()
            logger.error(f"Error creating approval: {e}")
            raise
    
    @staticmethod
    def get_pending_by_tenant(
        db: Session, 
        tenant_id: str,
        skip: int = 0,
        limit: int = 50
    ) -> tuple:
        """
        Get pending approvals for a tenant
        
        Returns: (approvals, total_count)
        """
        query = db.query(Approval).filter(
            Approval.tenant_id == tenant_id,
            Approval.is_pending == True
        )
        
        total = query.count()
        approvals = query.order_by(
            desc(Approval.submitted_at)
        ).offset(skip).limit(limit).all()
        
        return approvals, total
    
    @staticmethod
    def approve(
        db: Session,
        tenant_id: str,
        approval_id: str,
        notes: str
    ) -> Optional[Approval]:
        """
        Approve a payment
        """
        try:
            approval = db.query(Approval).filter(
                Approval.tenant_id == tenant_id,
                Approval.approval_id == approval_id
            ).first()
            
            if not approval:
                return None
            
            approval.approval_status = "approved"
            approval.decision_notes = notes
            approval.approved_at = datetime.utcnow()
            approval.is_pending = False
            db.commit()
            db.refresh(approval)
            
            logger.info(f"Approval approved: {approval_id}")
            return approval
        except Exception as e:
            db.rollback()
            logger.error(f"Error approving: {e}")
            raise
    
    @staticmethod
    def reject(
        db: Session,
        tenant_id: str,
        approval_id: str,
        notes: str
    ) -> Optional[Approval]:
        """
        Reject a payment
        """
        try:
            approval = db.query(Approval).filter(
                Approval.tenant_id == tenant_id,
                Approval.approval_id == approval_id
            ).first()
            
            if not approval:
                return None
            
            approval.approval_status = "rejected"
            approval.decision_notes = notes
            approval.is_pending = False
            db.commit()
            db.refresh(approval)
            
            logger.info(f"Approval rejected: {approval_id}")
            return approval
        except Exception as e:
            db.rollback()
            logger.error(f"Error rejecting: {e}")
            raise

# ============= USER CRUD =============

class UserCRUD:
    """Database operations for users"""
    
    @staticmethod
    def create(db: Session, tenant_id: str, user_data: dict) -> User:
        """
        Create a new user
        """
        try:
            # Hash password
            password = user_data.pop("password", None)
            if password:
                user_data["password_hash"] = hash_password(password)
            
            user = User(tenant_id=tenant_id, **user_data)
            db.add(user)
            db.commit()
            db.refresh(user)
            
            logger.info(f"User created: {user.email}")
            return user
        except Exception as e:
            db.rollback()
            logger.error(f"Error creating user: {e}")
            raise
    
    @staticmethod
    def get_by_email(db: Session, tenant_id: str, email: str) -> Optional[User]:
        """
        Get user by email (tenant-isolated)
        """
        return db.query(User).filter(
            User.tenant_id == tenant_id,
            User.email == email
        ).first()
    
    @staticmethod
    def get_by_id(db: Session, tenant_id: str, user_id: str) -> Optional[User]:
        """
        Get user by ID (tenant-isolated)
        """
        return db.query(User).filter(
            User.tenant_id == tenant_id,
            User.user_id == user_id
        ).first()
    
    @staticmethod
    def authenticate(db: Session, tenant_id: str, email: str, password: str) -> Optional[User]:
        """
        Authenticate user by email and password
        """
        user = UserCRUD.get_by_email(db, tenant_id, email)
        
        if not user:
            return None
        
        if not verify_password(password, user.password_hash):
            return None
        
        # Update last login
        user.last_login = datetime.utcnow()
        db.commit()
        
        return user

# ============= VENDOR CRUD =============

class VendorCRUD:
    """Database operations for vendors"""
    
    @staticmethod
    def create(db: Session, tenant_id: str, vendor_data: dict) -> Vendor:
        """
        Create a new vendor
        """
        try:
            vendor = Vendor(tenant_id=tenant_id, **vendor_data)
            db.add(vendor)
            db.commit()
            db.refresh(vendor)
            
            logger.info(f"Vendor created: {vendor.vendor_name}")
            return vendor
        except Exception as e:
            db.rollback()
            logger.error(f"Error creating vendor: {e}")
            raise
    
    @staticmethod
    def get_by_id(db: Session, tenant_id: str, vendor_id: str) -> Optional[Vendor]:
        """
        Get vendor by ID (tenant-isolated)
        """
        return db.query(Vendor).filter(
            Vendor.tenant_id == tenant_id,
            Vendor.vendor_id == vendor_id
        ).first()
    
    @staticmethod
    def list_by_tenant(
        db: Session,
        tenant_id: str,
        skip: int = 0,
        limit: int = 50
    ) -> tuple:
        """
        List vendors for a tenant
        
        Returns: (vendors, total_count)
        """
        query = db.query(Vendor).filter(
            Vendor.tenant_id == tenant_id,
            Vendor.is_active == True
        )
        
        total = query.count()
        vendors = query.order_by(
            desc(Vendor.created_at)
        ).offset(skip).limit(limit).all()
        
        return vendors, total
    
    @staticmethod
    def update(
        db: Session,
        tenant_id: str,
        vendor_id: str,
        update_data: dict
    ) -> Optional[Vendor]:
        """
        Update vendor information
        """
        try:
            vendor = VendorCRUD.get_by_id(db, tenant_id, vendor_id)
            if not vendor:
                return None
            
            for key, value in update_data.items():
                setattr(vendor, key, value)
            
            vendor.updated_at = datetime.utcnow()
            db.commit()
            db.refresh(vendor)
            
            logger.info(f"Vendor updated: {vendor_id}")
            return vendor
        except Exception as e:
            db.rollback()
            logger.error(f"Error updating vendor: {e}")
            raise

# ============= ACCOUNT CRUD =============

class AccountCRUD:
    """Database operations for accounts"""
    
    @staticmethod
    def create(db: Session, tenant_id: str, account_data: dict) -> Account:
        """
        Create a new account
        """
        try:
            account = Account(tenant_id=tenant_id, **account_data)
            db.add(account)
            db.commit()
            db.refresh(account)
            
            logger.info(f"Account created: {account.account_id}")
            return account
        except Exception as e:
            db.rollback()
            logger.error(f"Error creating account: {e}")
            raise
    
    @staticmethod
    def get_by_id(db: Session, tenant_id: str, account_id: str) -> Optional[Account]:
        """
        Get account by ID (tenant-isolated)
        """
        return db.query(Account).filter(
            Account.tenant_id == tenant_id,
            Account.account_id == account_id
        ).first()
    
    @staticmethod
    def list_by_tenant(db: Session, tenant_id: str) -> List[Account]:
        """
        List all active accounts for a tenant
        """
        return db.query(Account).filter(
            Account.tenant_id == tenant_id,
            Account.is_active == True
        ).all()

# ============= COMPLIANCE CHECK CRUD =============

class ComplianceCRUD:
    """Database operations for compliance checks"""
    
    @staticmethod
    def create(db: Session, tenant_id: str, check_data: dict) -> ComplianceCheck:
        """
        Create a new compliance check record
        """
        try:
            check = ComplianceCheck(
                tenant_id=tenant_id,
                **check_data
            )
            db.add(check)
            db.commit()
            db.refresh(check)
            
            logger.info(f"Compliance check created for {check_data.get('transaction_id')}")
            return check
        except Exception as e:
            db.rollback()
            logger.error(f"Error creating compliance check: {e}")
            raise
    
    @staticmethod
    def get_by_transaction(
        db: Session,
        tenant_id: str,
        transaction_id: str
    ) -> Optional[ComplianceCheck]:
        """
        Get compliance check for a payment
        """
        return db.query(ComplianceCheck).filter(
            ComplianceCheck.tenant_id == tenant_id,
            ComplianceCheck.transaction_id == transaction_id
        ).first()

print("✓ CRUD operations loaded")
print("  - Payment CRUD")
print("  - Approval CRUD")
print("  - User CRUD")
print("  - Vendor CRUD")
print("  - Account CRUD")
print("  - Compliance CRUD")
