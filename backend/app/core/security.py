"""
app/core/security.py
JWT authentication, password hashing, and token management
"""

from datetime import datetime, timedelta
from typing import Optional, Dict, Any
from jose import JWTError, jwt
from passlib.context import CryptContext
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer
import logging
from typing import Any

from app.config import get_settings

logger = logging.getLogger(__name__)

# ============= Password Configuration =============

# Bcrypt context for password hashing
pwd_context = CryptContext(
    schemes=["bcrypt"],
    deprecated="auto"
)

# ============= Token Configuration =============

settings = get_settings()
SECRET_KEY = settings.JWT_SECRET_KEY
ALGORITHM = settings.JWT_ALGORITHM
ACCESS_TOKEN_EXPIRE_HOURS = settings.JWT_EXPIRATION_HOURS
REFRESH_TOKEN_EXPIRE_DAYS = settings.REFRESH_TOKEN_EXPIRATION_DAYS

# ============= Password Hashing =============

def hash_password(password: str) -> str:
    """
    Hash a password using bcrypt
    
    Args:
        password: Plain text password
        
    Returns:
        Hashed password
    """
    return pwd_context.hash(password)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """
    Verify a plain password against a hashed password
    
    Args:
        plain_password: Plain text password
        hashed_password: Hashed password from database
        
    Returns:
        True if password matches, False otherwise
    """
    return pwd_context.verify(plain_password, hashed_password)

# ============= JWT Token Creation =============

def create_access_token(
    subject: Dict[str, Any],
    expires_delta: Optional[timedelta] = None
) -> str:
    """
    Create a JWT access token
    
    Args:
        subject: Data to encode in token (e.g., {"sub": user_id, "tenant_id": tenant_id})
        expires_delta: Token expiration time
        
    Returns:
        Encoded JWT token
        
    Example:
        token = create_access_token({
            "sub": "user_123",
            "tenant_id": "tenant_456",
            "role": "finance_manager"
        })
    """
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(hours=ACCESS_TOKEN_EXPIRE_HOURS)
    
    to_encode = subject.copy()
    to_encode.update({
        "exp": expire,
        "iat": datetime.utcnow(),
        "type": "access"
    })
    
    encoded_jwt = jwt.encode(
        to_encode,
        SECRET_KEY,
        algorithm=ALGORITHM
    )
    
    logger.info(f"Access token created for {subject.get('sub')}")
    return encoded_jwt

def create_refresh_token(
    subject: Dict[str, Any]
) -> str:
    """
    Create a JWT refresh token (longer expiration)
    
    Args:
        subject: Data to encode in token
        
    Returns:
        Encoded JWT refresh token
    """
    expire = datetime.utcnow() + timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS)
    
    to_encode = subject.copy()
    to_encode.update({
        "exp": expire,
        "iat": datetime.utcnow(),
        "type": "refresh"
    })
    
    encoded_jwt = jwt.encode(
        to_encode,
        SECRET_KEY,
        algorithm=ALGORITHM
    )
    
    logger.info(f"Refresh token created for {subject.get('sub')}")
    return encoded_jwt

# ============= JWT Token Verification =============

def verify_token(token: str) -> Dict[str, Any]:
    """
    Verify and decode a JWT token
    
    Args:
        token: JWT token to verify
        
    Returns:
        Decoded token payload
        
    Raises:
        HTTPException: If token is invalid or expired
    """
    try:
        payload = jwt.decode(
            token,
            SECRET_KEY,
            algorithms=[ALGORITHM]
        )
        
        # Check token type
        token_type = payload.get("type")
        if token_type not in ["access", "refresh"]:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid token type"
            )
        
        return payload
        
    except JWTError as e:
        logger.warning(f"Token verification failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials"
        )

# ============= Bearer Token Extraction =============

security = HTTPBearer()

async def get_token_from_header(credentials: Any = Depends(security)) -> str:
    """
    Extract bearer token from HTTP header
    
    Usage:
        @app.get("/protected")
        async def protected_route(token: str = Depends(get_token_from_header)):
            payload = verify_token(token)
            user_id = payload.get("sub")
    """
    return credentials.credentials

# ============= Current User Extraction =============

async def get_current_user(token: str = Depends(get_token_from_header)) -> Dict[str, Any]:
    """
    Get current user from JWT token
    
    Usage:
        @app.get("/me")
        async def get_current_user_info(current_user = Depends(get_current_user)):
            return {
                "user_id": current_user["sub"],
                "tenant_id": current_user["tenant_id"],
                "role": current_user["role"]
            }
    """
    payload = verify_token(token)
    
    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials"
        )
    
    return {
        "user_id": user_id,
        "tenant_id": payload.get("tenant_id"),
        "email": payload.get("email"),
        "role": payload.get("role"),
        "approval_limit": payload.get("approval_limit"),
        "approval_level": payload.get("approval_level")
    }

# ============= Permission Checking =============

def check_permission(required_permission: str):
    """
    Create a dependency to check if user has required permission

    Usage:
        @app.post("/payments")
        async def create_payment(
            current_user = Depends(get_current_user),
            _: None = Depends(check_permission("payment:create"))
        ):
            # Only users with payment:create permission can access
    """
    async def permission_checker(current_user = Depends(get_current_user)):
        # Map roles to permissions
        role = current_user.get("role")

        # Define role permissions - based on multi_tenant_rbac.py ROLE_PERMISSIONS
        role_permissions = {
            "tenant_admin": [
                # Full access to everything
                "payment:create", "payment:view", "payment:edit", "payment:cancel", "payment:bulk_upload", "payment:process",
                "approval:view", "approval:approve", "approval:reject", "approval:override",
                "compliance:view", "compliance:manage",
                "vendor:view", "vendor:create", "vendor:edit", "vendor:delete",
                "report:view", "report:export", "report:analytics",
                "settings:view", "settings:edit", "settings:billing", "settings:users", "settings:integrations",
                "team:view", "team:invite", "team:manage",
                "audit:view"
            ],
            "finance_manager": [
                # Create and manage payments, including settlement
                "payment:create", "payment:view", "payment:edit", "payment:bulk_upload", "payment:process",
                "approval:view",
                "vendor:view", "vendor:create",
                "report:view", "report:export",
                "team:view", "team:invite",
            ],
            "approver": [
                # Review and approve payments
                "payment:view",
                "approval:view", "approval:approve", "approval:reject",
                "compliance:view",
                "vendor:view",
                "report:view",
                "team:view",
            ],
            "director": [
                # High-level approvals and settlement
                "payment:view", "payment:process",
                "approval:view", "approval:approve", "approval:reject",
                "compliance:view",
                "vendor:view",
                "report:view", "report:analytics",
                "team:view", "team:invite",
            ],
            "accountant": [
                # View and reporting only
                "payment:view",
                "report:view", "report:export",
                "vendor:view",
                "team:view",
            ],
            "viewer": [
                # Read-only access
                "payment:view",
                "vendor:view",
                "report:view",
                "team:view",
            ],
            "cfo": [
                # Executive access - all operational + strategic including settlement
                "payment:view", "payment:create", "payment:process",
                "approval:view", "approval:approve", "approval:override",
                "compliance:view",
                "vendor:view",
                "report:view", "report:export", "report:analytics",
                "settings:view",
                "team:view", "team:invite", "team:manage",
                "audit:view",
            ],
            "auditor": [
                # Read-only compliance
                "payment:view",
                "compliance:view",
                "report:view",
                "audit:view",
                "team:view",
            ],
            "vendor_manager": [
                # Manage vendors only
                "vendor:view", "vendor:create", "vendor:edit",
                "payment:view",
                "team:view",
            ],
            "api_user": [
                # Programmatic access to payment APIs
                "payment:create", "payment:view",
            ],
        }

        permissions = role_permissions.get(role, [])

        # tenant_admin has all permissions
        if required_permission not in permissions:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Permission denied: {required_permission}. Your role '{role}' does not have access to this resource."
            )

        return True

    return permission_checker

# ============= Token Pair Response =============

class TokenResponse:
    """Token pair response model"""
    
    def __init__(self, user_data: Dict[str, Any]):
        self.access_token = create_access_token({
            "sub": user_data["user_id"],
            "tenant_id": user_data["tenant_id"],
            "email": user_data["email"],
            "role": user_data["role"],
            "approval_limit": user_data.get("approval_limit"),
            "approval_level": user_data.get("approval_level")
        })
        
        self.refresh_token = create_refresh_token({
            "sub": user_data["user_id"],
            "tenant_id": user_data["tenant_id"]
        })
    
    def dict(self):
        return {
            "access_token": self.access_token,
            "refresh_token": self.refresh_token,
            "token_type": "bearer"
        }

print("✓ Security module loaded")
print("  - Password hashing (bcrypt)")
print("  - JWT token creation")
print("  - Token verification")
print("  - User extraction")
print("  - Permission checking")
