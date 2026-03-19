#!/usr/bin/env python3
"""
Database initialization script
Run this manually if tables are not created automatically

Usage:
    python init_db.py
"""

import sys
import time
import logging
import os

# Set up logging first
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Print environment info
logger.info("=" * 60)
logger.info("Database Initialization Script")
logger.info("=" * 60)
logger.info(f"Python version: {sys.version}")
logger.info(f"Working directory: {os.getcwd()}")
logger.info("")

# Import after logging setup
try:
    from app.db.database import engine, Base
    from app.db import models
    logger.info("✓ Successfully imported database modules")
except ImportError as e:
    logger.error(f"✗ Failed to import modules: {e}")
    sys.exit(1)


def init_database(max_retries=5, retry_delay=2):
    """Initialize database tables with retry logic"""

    from app.config import get_settings
    settings = get_settings()

    logger.info(f"Database URL: {settings.DATABASE_URL}")
    logger.info("")

    for attempt in range(max_retries):
        try:
            logger.info(f"Attempt {attempt + 1}/{max_retries}: Connecting to database...")

            # Try to connect first
            with engine.connect() as conn:
                from sqlalchemy import text
                conn.execute(text("SELECT 1"))
                conn.commit()
                logger.info("✓ Database connection successful")

            # Create all tables
            logger.info("Creating database tables from models...")
            logger.info(f"  - Importing models: {models.__name__}")

            Base.metadata.create_all(bind=engine)

            # List created tables
            inspector = __import__('sqlalchemy').inspect(engine)
            tables = inspector.get_table_names()
            logger.info(f"✓ Tables in database ({len(tables)}):")
            for table in tables:
                logger.info(f"    - {table}")

            logger.info("")
            logger.info("✓ Database initialization completed successfully")
            logger.info("✓ All tables created/verified")
            return True

        except Exception as e:
            logger.error(f"✗ Attempt {attempt + 1} failed: {type(e).__name__}: {e}")

            import traceback
            logger.debug(traceback.format_exc())

            if attempt < max_retries - 1:
                logger.info(f"Retrying in {retry_delay} seconds...")
                time.sleep(retry_delay)
            else:
                logger.error("")
                logger.error(f"✗ Failed to initialize database after {max_retries} attempts")
                logger.error("Troubleshooting:")
                logger.error("  1. Check if PostgreSQL is running")
                logger.error("  2. Verify DATABASE_URL in .env file")
                logger.error("  3. Check network connectivity to database")
                logger.error(f"  4. DATABASE_URL: {settings.DATABASE_URL}")
                return False

    return False


if __name__ == "__main__":
    logger.info("=" * 60)
    logger.info("Database Initialization Script")
    logger.info("=" * 60)

    success = init_database(max_retries=5, retry_delay=2)

    if success:
        logger.info("=" * 60)
        logger.info("✓ Database is ready!")
        logger.info("=" * 60)
        sys.exit(0)
    else:
        logger.info("=" * 60)
        logger.error("✗ Database initialization failed")
        logger.error("=" * 60)
        sys.exit(1)
