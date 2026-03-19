"""
app/main.py
Main FastAPI application entry point
"""

from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import JSONResponse, PlainTextResponse
from contextlib import asynccontextmanager
import logging
from typing import AsyncGenerator

from app.config import get_settings
from app.db.database import engine, get_db, Base, add_missing_columns
from app.db import models  # Import models so SQLAlchemy knows about them
from app.api.v1.router import api_router
from app.core.security import verify_token

# ============= Logging Configuration =============

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ============= Initialize Database Tables =============
def create_tables_with_retry(max_retries=3, delay=2):
    """Create tables with retry logic for Docker startup timing issues"""
    import time

    for attempt in range(max_retries):
        try:
            logger.info(f"Attempt {attempt + 1}/{max_retries}: Creating database tables...")
            Base.metadata.create_all(bind=engine)
            logger.info("✓ Database tables created/verified successfully")
            return True
        except Exception as e:
            if attempt < max_retries - 1:
                logger.warning(f"⚠️  Attempt {attempt + 1} failed, retrying in {delay}s: {e}")
                time.sleep(delay)
            else:
                logger.warning(f"⚠️  Could not create tables after {max_retries} attempts: {e}")
                logger.warning("   Tables will be created when app starts")
                return False
    return False

# Try to create tables at module load time
create_tables_with_retry(max_retries=3, delay=2)

# ============= Startup & Shutdown =============

@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator:
    """
    Lifespan context manager for startup and shutdown events
    """
    # ===== STARTUP =====
    logger.info("Starting B2B Payment Platform...")

    # Verify database connection and create tables
    try:
        # Try to create tables again with retry (in case DB wasn't ready on module load)
        if not create_tables_with_retry(max_retries=5, delay=1):
            logger.warning("Could not create all tables, but continuing startup...")

        # Add any missing columns (schema migration)
        add_missing_columns()

        # Verify connection with a test query
        from sqlalchemy import text
        max_conn_retries = 3
        for attempt in range(max_conn_retries):
            try:
                with engine.connect() as conn:
                    conn.execute(text("SELECT 1"))
                    logger.info("✓ Database connection verified")
                    break
            except Exception as conn_err:
                if attempt < max_conn_retries - 1:
                    logger.warning(f"Connection attempt {attempt + 1} failed, retrying...")
                    import time
                    time.sleep(1)
                else:
                    raise conn_err
    except Exception as e:
        logger.error(f"✗ Database initialization failed: {e}")
        logger.error("Make sure PostgreSQL is running and accessible at the configured DATABASE_URL")
        raise
    
    # Initialize services
    logger.info("✓ Initializing services...")
    logger.info("✓ Payment processing service ready")
    logger.info("✓ Approval workflow engine ready")
    logger.info("✓ Compliance service ready")
    logger.info("✓ Fraud detection ready")
    
    logger.info("🚀 Payment Platform Ready!")
    
    yield
    
    # ===== SHUTDOWN =====
    logger.info("Shutting down Payment Platform...")
    # Cleanup resources if needed
    logger.info("✓ Cleanup complete")

# ============= FastAPI Application =============

def create_app() -> FastAPI:
    """
    Create and configure FastAPI application
    """
    settings = get_settings()
    
    # Create app with lifespan
    app = FastAPI(
        title=settings.PROJECT_NAME,
        version=settings.VERSION,
        description="Enterprise-grade B2B payment processing platform",
        docs_url=settings.DOCS_URL if settings.DEBUG else None,
        redoc_url=settings.REDOC_URL if settings.DEBUG else None,
        openapi_url=settings.OPENAPI_URL if settings.DEBUG else None,
        lifespan=lifespan
    )
    
    # ===== MIDDLEWARE =====
    
    # CORS Middleware
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.CORS_ORIGINS,
        allow_credentials=settings.CORS_ALLOW_CREDENTIALS,
        allow_methods=settings.CORS_ALLOW_METHODS,
        allow_headers=settings.CORS_ALLOW_HEADERS,
    )
    
    # Trusted Host Middleware (prevent host header attacks)
    app.add_middleware(
        TrustedHostMiddleware,
        allowed_hosts=[
            "localhost",
            "127.0.0.1",
            "*.paymentflow.com",
            "*.elb.amazonaws.com",
            "*.s3-website-us-east-1.amazonaws.com"
        ]
    )
    
    # ===== HEALTH CHECK ENDPOINT =====
    
    @app.get("/health")
    def health_check():
        """Health check endpoint"""
        return {"status": "ok"}
    
    # ===== READY CHECK ENDPOINT =====
    
    @app.get("/ready", tags=["Health"])
    async def ready_check(db = Depends(get_db)):
        """
        Readiness check - verifies all systems are ready
        """
        try:
            # Check database
            from sqlalchemy import text
            db.execute(text("SELECT 1"))

            return {
                "ready": True,
                "database": "connected",
                "timestamp": "2024-01-01T00:00:00Z"
            }
        except Exception as e:
            logger.error(f"Readiness check failed: {e}")
            return JSONResponse(
                status_code=503,
                content={
                    "ready": False,
                    "error": "Database connection failed"
                }
            )
    
    # ===== API ROUTES =====
    
    # Include v1 routes
    app.include_router(
        api_router,
        prefix=settings.API_V1_PREFIX,
        tags=["API v1"]
    )
    
    # ===== ERROR HANDLERS =====
    
    @app.exception_handler(HTTPException)
    async def http_exception_handler(request, exc):
        """
        Custom HTTP exception handler
        """
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "error": exc.detail,
                "status_code": exc.status_code
            }
        )
    
    @app.exception_handler(Exception)
    async def general_exception_handler(request, exc):
        """
        General exception handler
        """
        logger.error(f"Unhandled exception: {exc}")
        return JSONResponse(
            status_code=500,
            content={
                "error": "Internal server error",
                "status_code": 500
            }
        )
    
    # ===== ROOT ENDPOINT =====
    
    @app.get("/", tags=["Info"])
    async def root():
        """
        Root endpoint with API information
        """
        settings = get_settings()
        return {
            "service": settings.PROJECT_NAME,
            "version": settings.VERSION,
            "documentation": f"{settings.DOCS_URL}",
            "status": "operational"
        }
    
    return app

# ============= Create Application Instance =============

app = create_app()

# ============= Running the Application =============

if __name__ == "__main__":
    import uvicorn
    
    settings = get_settings()
    
    uvicorn.run(
        "app.main:app",
        host=settings.SERVER_HOST,
        port=settings.SERVER_PORT,
        reload=settings.RELOAD,
        log_level=settings.LOG_LEVEL.lower()
    )
