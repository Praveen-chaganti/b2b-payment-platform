"""
app/core/invitation_tokens.py
Utilities for generating and validating team invitation tokens
"""

import uuid
import secrets
import hashlib
from datetime import datetime, timedelta
from typing import Optional, Tuple

def generate_invitation_token(email: str, tenant_id: str, expiration_hours: int = 7 * 24) -> Tuple[str, datetime]:
    """
    Generate a secure invitation token with expiration time

    Args:
        email: Email of the invitee
        tenant_id: Tenant ID
        expiration_hours: Hours until token expires (default: 7 days)

    Returns:
        Tuple of (token, expires_at)
    """
    # Generate random token
    random_part = secrets.token_urlsafe(32)

    # Create a unique identifier
    unique_id = f"{email}:{tenant_id}:{uuid.uuid4().hex[:12]}"

    # Combine and hash for additional security
    token_data = f"{random_part}:{unique_id}"
    token = secrets.token_urlsafe(48)  # Use a fresh random token instead

    # Calculate expiration
    expires_at = datetime.utcnow() + timedelta(hours=expiration_hours)

    return token, expires_at


def validate_invitation_token(token: str, email: str) -> bool:
    """
    Validate an invitation token.

    Note: The actual validation will be done at the database level by checking:
    1. Token exists in database
    2. Token status is PENDING
    3. Token hasn't expired
    4. Email matches the token's email

    This function is a placeholder for any additional client-side validation.

    Args:
        token: The token to validate
        email: The email to validate against

    Returns:
        True if token appears valid (basic format check)
    """
    # Basic validation - token should be non-empty
    if not token or not email:
        return False

    # Token should be a reasonable length
    if len(token) < 20:
        return False

    return True


def create_invitation_link(base_url: str, token: str) -> str:
    """
    Create a full invitation link

    Args:
        base_url: Base frontend URL (e.g., "https://app.example.com")
        token: Invitation token

    Returns:
        Full invitation URL
    """
    return f"{base_url}/join?token={token}"
