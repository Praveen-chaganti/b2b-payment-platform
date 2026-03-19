"""
app/config.py
Configuration management for the FastAPI application
"""

from pydantic_settings import BaseSettings
from functools import lru_cache
from typing import Optional
import os

class Settings(BaseSettings):
    # ============= Server Configuration =============
    PROJECT_NAME: str = "B2B Payment Platform"
    VERSION: str = "1.0.0"
    DEBUG: bool = False
    ENVIRONMENT: str = "development"
    SERVER_HOST: str = "0.0.0.0"
    SERVER_PORT: int = 8000
    RELOAD: bool = False
    
    # ============= API Configuration =============
    API_V1_PREFIX: str = "/api/v1"
    OPENAPI_URL: str = "/openapi.json"
    DOCS_URL: str = "/docs"
    REDOC_URL: str = "/redoc"
    
    # ============= Database Configuration =============
    DATABASE_URL: str = "postgresql://user:password@localhost:5432/payment_platform"
    DATABASE_POOL_SIZE: int = 20
    DATABASE_POOL_RECYCLE: int = 3600
    DATABASE_ECHO: bool = False
    
    # ============= Redis Configuration =============
    REDIS_URL: str = "redis://localhost:6379"
    REDIS_CACHE_TTL: int = 3600  # 1 hour
    
    # ============= JWT Configuration =============
    JWT_SECRET_KEY: str = "your-super-secret-key-change-in-production"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRATION_HOURS: int = 24
    REFRESH_TOKEN_EXPIRATION_DAYS: int = 7
    
    # ============= Security =============
    CORS_ORIGINS: list = [
        "http://localhost:3000",
        "http://localhost:8000",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:8000",
        "http://b2b-payment-demo-frontend.s3-website-us-east-1.amazonaws.com",
        "https://b2b-payment-demo-frontend.s3-website-us-east-1.amazonaws.com"
    ]
    CORS_ALLOW_CREDENTIALS: bool = True
    CORS_ALLOW_METHODS: list = ["*"]
    CORS_ALLOW_HEADERS: list = ["*"]
    
    # ============= Qdrant Vector DB (Fraud Detection) =============
    QDRANT_URL: str = "http://localhost:6333"
    QDRANT_API_KEY: Optional[str] = None
    QDRANT_COLLECTION_NAME: str = "fraud_detection"
    
    # ============= Temporal Workflow Engine =============
    TEMPORAL_HOST: str = "localhost"
    TEMPORAL_PORT: int = 7233
    TEMPORAL_NAMESPACE: str = "default"
    
    # ============= Anthropic API (Autonomous Agent) =============
    ANTHROPIC_API_KEY: str = ""
    ANTHROPIC_MODEL: str = "claude-opus-4-20250805"
    
    # ============= AWS Configuration =============
    AWS_REGION: str = "us-east-1"
    AWS_ACCESS_KEY_ID: Optional[str] = None
    AWS_SECRET_ACCESS_KEY: Optional[str] = None
    AWS_DYNAMODB_TABLE: Optional[str] = None
    
    # ============= Payment Network APIs =============
    ACH_API_KEY: str = ""
    WIRE_API_KEY: str = ""
    FED_NOW_API_KEY: str = ""
    SWIFT_API_KEY: str = ""
    
    # ============= Compliance Services =============
    OFAC_API_KEY: str = ""
    SANCTIONS_API_KEY: str = ""
    SANCTIONS_CHECK_ENABLED: bool = True
    AML_CHECK_ENABLED: bool = True
    KYC_CHECK_ENABLED: bool = True
    
    # ============= Email Configuration =============
    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = "noreply@paymentflow.com"
    
    # ============= Logging Configuration =============
    LOG_LEVEL: str = "INFO"
    LOG_FORMAT: str = "json"
    
    # ============= Feature Flags =============
    ENABLE_FRAUD_DETECTION: bool = True
    ENABLE_AUTO_APPROVAL: bool = True
    ENABLE_WEBHOOKS: bool = True
    ENABLE_RECURRING_PAYMENTS: bool = True
    
    # ============= Approval Thresholds =============
    AUTO_APPROVAL_THRESHOLD: float = 5000.0  # $5,000
    MANAGER_APPROVAL_MAX: float = 50000.0    # $50,000
    DIRECTOR_APPROVAL_MAX: float = 500000.0  # $500,000
    
    class Config:
        env_file = ".env"
        case_sensitive = True

@lru_cache()
def get_settings() -> Settings:
    """
    Get application settings (cached)
    Uses .env file for configuration
    """
    return Settings()

# ============= Usage in Application =============
"""
from app.config import get_settings

@app.get("/config")
async def get_config():
    settings = get_settings()
    return {
        "project": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "environment": settings.ENVIRONMENT
    }
"""
