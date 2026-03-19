"""
Script to seed test accounts for payment creation testing
Run this to add test accounts to your database

Usage:
    python3 seed_test_accounts.py
    or
    python3 -m seed_test_accounts
"""

import sys
import os

# Add backend directory to path
backend_dir = '/Users/praveenchagnti/Workspace/b2b-payment-platform/backend'
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

import logging
from datetime import datetime

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

def seed_test_accounts():
    """Add test accounts for the current user's tenant"""

    try:
        from sqlalchemy.orm import Session
        from app.db.database import SessionLocal, engine
        from app.db.models import Account, Tenant, User

        db = SessionLocal()

        # Check if database is ready
        try:
            db.execute("SELECT 1")
            logger.info("✓ Database connection verified")
        except Exception as e:
            logger.error(f"✗ Failed to connect to database: {e}")
            logger.error("Make sure PostgreSQL is running")
            return

        # Get the first user (if any)
        user = db.query(User).first()

        if not user:
            logger.error("✗ No users found in database. Please create a user account first.")
            logger.info("Steps:")
            logger.info("1. Start the application")
            logger.info("2. Go to /register and create an account")
            logger.info("3. Run this script again")
            return

        tenant_id = user.tenant_id
        logger.info(f"✓ Found user: {user.email}")
        logger.info(f"✓ Adding test accounts for tenant: {tenant_id}")

        # Create test accounts
        test_accounts = [
            {
                "account_name": "Operating Account",
                "account_number": "1234567890",
                "routing_number": "021000021",
                "bank_name": "First National Bank",
                "balance": 500000.00,
                "available_balance": 500000.00,
                "daily_ach_limit": 100000.00,
                "daily_wire_limit": 1000000.00,
                "daily_rtp_limit": 50000.00,
                "monthly_limit": 5000000.00
            },
            {
                "account_name": "Treasury Account",
                "account_number": "0987654321",
                "routing_number": "021000021",
                "bank_name": "First National Bank",
                "balance": 1000000.00,
                "available_balance": 1000000.00,
                "daily_ach_limit": 250000.00,
                "daily_wire_limit": 2000000.00,
                "daily_rtp_limit": 100000.00,
                "monthly_limit": 10000000.00
            }
        ]

        for acc_data in test_accounts:
            # Check if account already exists
            existing = db.query(Account).filter(
                Account.tenant_id == tenant_id,
                Account.account_number == acc_data["account_number"]
            ).first()

            if existing:
                logger.info(f"Account '{acc_data['account_name']}' already exists")
                continue

            account = Account(
                tenant_id=tenant_id,
                account_name=acc_data["account_name"],
                account_number=acc_data["account_number"],
                routing_number=acc_data["routing_number"],
                bank_name=acc_data["bank_name"],
                balance=acc_data["balance"],
                available_balance=acc_data["available_balance"],
                daily_ach_limit=acc_data["daily_ach_limit"],
                daily_wire_limit=acc_data["daily_wire_limit"],
                daily_rtp_limit=acc_data["daily_rtp_limit"],
                monthly_limit=acc_data["monthly_limit"],
                is_active=True,
                kyc_verified=True
            )

            db.add(account)
            logger.info(f"✓ Created account: {acc_data['account_name']}")

        db.commit()
        logger.info("✓ Test accounts seeded successfully!")
        logger.info("")
        logger.info("="*50)
        logger.info("PAYMENT CREATION IS NOW READY!")
        logger.info("="*50)
        logger.info("1. Go to: http://localhost:3000/payments/create")
        logger.info("2. Select one of the accounts from the dropdown")
        logger.info("3. Fill in the payment details and submit")
        logger.info("="*50)

    except Exception as e:
        logger.error(f"✗ Error seeding accounts: {e}")
        import traceback
        traceback.print_exc()
        if 'db' in locals():
            db.rollback()
            db.close()
        raise

if __name__ == "__main__":
    logger.info("="*50)
    logger.info("B2B Payment Platform - Test Account Seeder")
    logger.info("="*50)
    seed_test_accounts()
