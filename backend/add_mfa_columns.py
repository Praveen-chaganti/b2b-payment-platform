"""
Script to add missing MFA columns to the users table
Run this to update the database schema
"""

import logging
from sqlalchemy import text, inspect
from app.db.database import engine

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

def add_mfa_columns():
    """Add MFA columns to users table if they don't exist"""

    try:
        with engine.connect() as conn:
            # Check if columns already exist
            inspector = inspect(engine)
            columns = [col['name'] for col in inspector.get_columns('users')]

            logger.info(f"Current columns in users table: {columns}")

            # Add is_mfa_enabled if it doesn't exist
            if 'is_mfa_enabled' not in columns:
                logger.info("Adding is_mfa_enabled column...")
                conn.execute(text("""
                    ALTER TABLE users
                    ADD COLUMN is_mfa_enabled BOOLEAN DEFAULT FALSE
                """))
                conn.commit()
                logger.info("✓ is_mfa_enabled column added")
            else:
                logger.info("✓ is_mfa_enabled column already exists")

            # Add mfa_secret if it doesn't exist
            if 'mfa_secret' not in columns:
                logger.info("Adding mfa_secret column...")
                conn.execute(text("""
                    ALTER TABLE users
                    ADD COLUMN mfa_secret VARCHAR(500)
                """))
                conn.commit()
                logger.info("✓ mfa_secret column added")
            else:
                logger.info("✓ mfa_secret column already exists")

            logger.info("✓ Database schema updated successfully!")

    except Exception as e:
        logger.error(f"✗ Error adding columns: {e}")
        raise

if __name__ == "__main__":
    logger.info("Starting database schema update...")
    add_mfa_columns()
    logger.info("✓ Migration complete!")
