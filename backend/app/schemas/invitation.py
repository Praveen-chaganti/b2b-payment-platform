"""
app/schemas/invitation.py
Pydantic schemas for team invitation operations
"""

from pydantic import BaseModel, EmailStr, Field
from datetime import datetime
from typing import Optional

# ============= Request Models =============

class InviteTeamMemberRequest(BaseModel):
    """Request to invite a team member"""
    email: EmailStr
    role: str = Field(default="viewer")
    message: Optional[str] = None


class AcceptInvitationRequest(BaseModel):
    """Request to accept an invitation"""
    token: str = Field(...)
    full_name: str = Field(...)
    password: str = Field(...)


# ============= Response Models =============

class InvitationResponse(BaseModel):
    """Response for an invitation"""
    invitation_id: str
    email: str
    role: str
    status: str
    invited_by: str
    created_at: datetime
    expires_at: datetime
    message: Optional[str] = None

    class Config:
        from_attributes = True


class TeamMemberResponse(BaseModel):
    """Response for a team member"""
    id: str
    name: str
    email: str
    role: str
    status: str
    joined: Optional[str] = None
    invitation_status: Optional[str] = None  # pending, accepted, expired, revoked

    class Config:
        from_attributes = True


class InvitationCreatedResponse(BaseModel):
    """Response when an invitation is created"""
    status: str
    invitation_id: str
    email: str
    role: str
    invitation_link: str
    message: str


class InvitationAcceptedResponse(BaseModel):
    """Response when an invitation is accepted"""
    status: str
    user_id: str
    email: str
    role: str
    message: str


class TeamListResponse(BaseModel):
    """Response for listing team members and invitations"""
    items: list
    total: int
    pending_invitations: int
    skip: int
    limit: int
    has_more: bool
