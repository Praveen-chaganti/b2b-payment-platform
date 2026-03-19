"""
app/db/database.py
Database connection and session management
"""

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, Session, declarative_base
import logging
from app.config import Settings

logger = logging.getLogger(__name__)
settings = Settings()

Base = declarative_base()

engine = create_engine(
    settings.DATABASE_URL,
    pool_size=settings.DATABASE_POOL_SIZE,
    max_overflow=10,
    pool_pre_ping=True,
    echo=settings.DATABASE_ECHO,
)

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
    expire_on_commit=False,
)

def get_db() -> Session:
    """Get database session dependency"""
    db = SessionLocal()
    try:
        yield db
    except Exception as e:
        db.rollback()
        logger.error(f"Database error: {e}")
        raise
    finally:
        db.close()

def init_db():
    """Initialize database"""
    try:
        with engine.connect() as conn:
            logger.info("✓ Database connected successfully")
    except Exception as e:
        logger.error(f"✗ Failed to connect to database: {e}")
        raise

def add_missing_columns():
    """Add missing columns to existing tables (schema migration)"""
    try:
        from sqlalchemy import text, inspect

        with engine.connect() as conn:
            inspector = inspect(engine)

            # ===== Users Table =====
            if 'users' in inspector.get_table_names():
                columns = [col['name'] for col in inspector.get_columns('users')]

                # Add phone if it doesn't exist
                if 'phone' not in columns:
                    logger.info("Adding phone column to users table...")
                    try:
                        conn.execute(text("""
                            ALTER TABLE users
                            ADD COLUMN phone VARCHAR(20)
                        """))
                        conn.commit()
                        logger.info("✓ phone column added")
                    except Exception as e:
                        logger.warning(f"Could not add phone: {e}")
                        conn.rollback()

                # Add is_mfa_enabled if it doesn't exist
                if 'is_mfa_enabled' not in columns:
                    logger.info("Adding is_mfa_enabled column to users table...")
                    try:
                        conn.execute(text("""
                            ALTER TABLE users
                            ADD COLUMN is_mfa_enabled BOOLEAN DEFAULT FALSE
                        """))
                        conn.commit()
                        logger.info("✓ is_mfa_enabled column added")
                    except Exception as e:
                        logger.warning(f"Could not add is_mfa_enabled: {e}")
                        conn.rollback()

                # Add mfa_secret if it doesn't exist
                if 'mfa_secret' not in columns:
                    logger.info("Adding mfa_secret column to users table...")
                    try:
                        conn.execute(text("""
                            ALTER TABLE users
                            ADD COLUMN mfa_secret VARCHAR(500)
                        """))
                        conn.commit()
                        logger.info("✓ mfa_secret column added")
                    except Exception as e:
                        logger.warning(f"Could not add mfa_secret: {e}")
                        conn.rollback()

            # ===== Tenants Table =====
            if 'tenants' in inspector.get_table_names():
                columns = [col['name'] for col in inspector.get_columns('tenants')]

                # Define columns to add with their SQL definitions
                new_columns = [
                    ('industry', "VARCHAR(100)"),
                    ('employee_count', "VARCHAR(50)"),
                    ('business_type', "VARCHAR(100)"),
                    ('tax_id', "VARCHAR(50)"),
                    ('annual_volume', "VARCHAR(50)"),
                    ('bank_name', "VARCHAR(255)"),
                    ('account_number', "VARCHAR(255)"),
                    ('routing_number', "VARCHAR(9)"),
                    ('account_holder', "VARCHAR(255)"),
                    ('bank_verified', "BOOLEAN DEFAULT FALSE"),
                    ('kyc_verified_at', "TIMESTAMP"),
                ]

                for col_name, col_type in new_columns:
                    if col_name not in columns:
                        logger.info(f"Adding {col_name} column to tenants table...")
                        try:
                            conn.execute(text(f"""
                                ALTER TABLE tenants
                                ADD COLUMN {col_name} {col_type}
                            """))
                            conn.commit()
                            logger.info(f"✓ {col_name} column added")
                        except Exception as e:
                            logger.warning(f"Could not add {col_name}: {e}")
                            conn.rollback()

            # ===== Payments Table =====
            if 'payments' in inspector.get_table_names():
                columns = [col['name'] for col in inspector.get_columns('payments')]

                # Define columns for international payment support
                payment_columns = [
                    ('payee_iban', "VARCHAR(34)"),
                    ('payee_swift_code', "VARCHAR(11)"),
                    ('payee_bank_name', "VARCHAR(255)"),
                    ('payee_country', "VARCHAR(2) DEFAULT 'US'"),
                ]

                for col_name, col_type in payment_columns:
                    if col_name not in columns:
                        logger.info(f"Adding {col_name} column to payments table...")
                        try:
                            conn.execute(text(f"""
                                ALTER TABLE payments
                                ADD COLUMN {col_name} {col_type}
                            """))
                            conn.commit()
                            logger.info(f"✓ {col_name} column added")
                        except Exception as e:
                            logger.warning(f"Could not add {col_name}: {e}")
                            conn.rollback()

    except Exception as e:
        logger.warning(f"Schema migration check failed (non-critical): {e}")

def close_db():
    """Close database connections"""
    engine.dispose()