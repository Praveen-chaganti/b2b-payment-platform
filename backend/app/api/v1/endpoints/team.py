"""
app/api/v1/endpoints/team.py
HTTP endpoints for team management
"""

from fastapi import APIRouter, Depends, HTTPException, status, Query
from pydantic import BaseModel, EmailStr
from sqlalchemy.orm import Session
from datetime import datetime
import logging
import uuid
import os

from app.db.database import get_db
from app.core.security import get_current_user, check_permission
from app.db.models import User, UserRole, TeamInvitation, InvitationStatus
from app.core.invitation_tokens import generate_invitation_token, create_invitation_link
from app.schemas.invitation import (
    InviteTeamMemberRequest,
    AcceptInvitationRequest,
    InvitationCreatedResponse,
    InvitationAcceptedResponse,
)

logger = logging.getLogger(__name__)

# ============= Router =============

router = APIRouter(
    prefix="/team",
    tags=["Team"]
)

# ============= GET TEAM MEMBERS (WITH INVITATION STATUS) =============

@router.get(
    "",
    summary="Get team members"
)
async def get_team_members(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    _: None = Depends(check_permission("team:view"))
):
    """
    Get all team members for the current tenant (including pending invitations)

    **Query Parameters:**
    - skip: Number of members to skip (pagination)
    - limit: Number of members to return (max 100)

    **Returns:**
    List of team members and pending invitations with roles and status
    """

    tenant_id = current_user["tenant_id"]

    try:
        # Get total count of active users
        total = db.query(User).filter(
            User.tenant_id == tenant_id
        ).count()

        # Get users
        users = db.query(User).filter(
            User.tenant_id == tenant_id
        ).order_by(User.created_at.desc()).offset(skip).limit(limit).all()

        # Transform to response format
        members = []
        for user in users:
            member = {
                "id": user.user_id,
                "name": user.full_name,
                "email": user.email,
                "role": user.role.value if user.role else "viewer",
                "status": "Active" if user.is_active else "Inactive",
                "joined": user.created_at.strftime("%Y-%m-%d") if user.created_at else "",
                "type": "user"
            }
            members.append(member)

        # Get pending invitations
        pending_invitations = db.query(TeamInvitation).filter(
            TeamInvitation.tenant_id == tenant_id,
            TeamInvitation.status == InvitationStatus.PENDING
        ).all()

        pending_count = len(pending_invitations)

        # Add pending invitations to members list
        frontend_url = os.getenv("FRONTEND_URL", "http://localhost:5173")
        for invitation in pending_invitations:
            invitation_link = f"{frontend_url}/join?token={invitation.token}"
            invitation_item = {
                "id": invitation.invitation_id,
                "email": invitation.email,
                "role": invitation.role.value if invitation.role else "viewer",
                "status": "Pending",
                "type": "invitation",
                "invitation_status": invitation.status.value,
                "expires_at": invitation.expires_at.strftime("%Y-%m-%d") if invitation.expires_at else "",
                "invitation_link": invitation_link,
                "token": invitation.token  # For admin visibility and sharing
            }
            members.append(invitation_item)

        logger.info(f"Team members retrieved for tenant: {tenant_id}")

        return {
            "items": members,
            "total": total,
            "pending_invitations": pending_count,
            "skip": skip,
            "limit": limit,
            "has_more": (skip + limit) < (total + pending_count)
        }

    except Exception as e:
        logger.error(f"Error retrieving team members: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error retrieving team members"
        )

# ============= INVITE TEAM MEMBER (WITH TOKEN) =============

@router.post(
    "/invite",
    response_model=InvitationCreatedResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Invite a team member"
)
async def invite_team_member(
    invite_data: InviteTeamMemberRequest,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    _: None = Depends(check_permission("team:invite"))
):
    """
    Invite a new team member with invitation token and link

    **Required Permission:** team:invite

    **Request:**
    ```json
    {
      "email": "user@company.com",
      "role": "finance_manager",
      "message": "Welcome to the team!"
    }
    ```

    **Response:** Invitation details with unique token and link
    """

    tenant_id = current_user["tenant_id"]

    try:
        # Check if user already exists
        existing_user = db.query(User).filter(
            User.email == invite_data.email,
            User.tenant_id == tenant_id
        ).first()

        if existing_user:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="User already exists in this tenant"
            )

        # Check if invitation already exists and is pending
        existing_invitation = db.query(TeamInvitation).filter(
            TeamInvitation.email == invite_data.email,
            TeamInvitation.tenant_id == tenant_id,
            TeamInvitation.status == InvitationStatus.PENDING
        ).first()

        if existing_invitation:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Pending invitation already exists for this email"
            )

        # Map role string to enum
        role_mapping = {
            "tenant_admin": UserRole.TENANT_ADMIN,
            "finance_manager": UserRole.FINANCE_MANAGER,
            "approver": UserRole.APPROVER,
            "accountant": UserRole.ACCOUNTANT,
            "viewer": UserRole.VIEWER,
        }

        role = role_mapping.get(invite_data.role.lower(), UserRole.VIEWER)

        # Generate invitation token
        token, expires_at = generate_invitation_token(
            invite_data.email,
            tenant_id,
            expiration_hours=7 * 24  # 7 days
        )

        # Create invitation record
        invitation = TeamInvitation(
            invitation_id=f"inv_{uuid.uuid4().hex[:12]}",
            tenant_id=tenant_id,
            email=invite_data.email,
            invited_by=current_user["user_id"],
            role=role,
            token=token,
            status=InvitationStatus.PENDING,
            expires_at=expires_at,
            message=invite_data.message or ""
        )

        db.add(invitation)
        db.commit()

        # Create invitation link
        frontend_url = os.getenv("FRONTEND_URL", "http://localhost:5173")
        invitation_link = create_invitation_link(frontend_url, token)

        logger.info(f"Team member invited: {invite_data.email} to tenant {tenant_id} with token")

        return InvitationCreatedResponse(
            status="invited",
            invitation_id=invitation.invitation_id,
            email=invite_data.email,
            role=role.value,
            invitation_link=invitation_link,
            message=f"Invitation sent to {invite_data.email}. Link expires in 7 days."
        )

    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        error_message = str(e)
        logger.error(f"Error inviting team member: {e}")

        # Check for duplicate invitation error
        if "uq_invitation_per_tenant_email" in error_message or "duplicate key" in error_message:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Pending invitation already exists for this email"
            )

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error inviting team member"
        )

# ============= ACCEPT INVITATION =============

@router.post(
    "/invitations/{token}/accept",
    response_model=InvitationAcceptedResponse,
    status_code=status.HTTP_200_OK,
    summary="Accept team member invitation"
)
async def accept_invitation(
    token: str,
    accept_data: AcceptInvitationRequest,
    db: Session = Depends(get_db)
):
    """
    Accept a team member invitation and create user account

    **Path Parameters:**
    - token: Invitation token from email link

    **Request:**
    ```json
    {
      "token": "invitation_token",
      "full_name": "John Doe",
      "password": "secure_password"
    }
    ```

    **Response:** User account created and invitation accepted
    """

    try:
        # Find invitation by token
        invitation = db.query(TeamInvitation).filter(
            TeamInvitation.token == token,
            TeamInvitation.status == InvitationStatus.PENDING
        ).first()

        if not invitation:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Invitation not found or already accepted"
            )

        # Check if token has expired
        if invitation.expires_at < datetime.utcnow():
            invitation.status = InvitationStatus.EXPIRED
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invitation has expired"
            )

        # Import password hashing
        from app.core.security import hash_password

        # Create user account
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        new_user = User(
            user_id=user_id,
            tenant_id=invitation.tenant_id,
            email=invitation.email,
            full_name=accept_data.full_name,
            password_hash=hash_password(accept_data.password),
            role=invitation.role,
            is_active=True,
            is_verified=True,  # Email already verified via token
            created_at=datetime.utcnow()
        )

        # Update invitation status
        invitation.status = InvitationStatus.ACCEPTED
        invitation.accepted_by = user_id
        invitation.accepted_at = datetime.utcnow()

        db.add(new_user)
        db.commit()

        logger.info(f"Invitation accepted: {invitation.email} for tenant {invitation.tenant_id}")

        return InvitationAcceptedResponse(
            status="accepted",
            user_id=user_id,
            email=invitation.email,
            role=invitation.role.value,
            message=f"Welcome {accept_data.full_name}! Your account has been created."
        )

    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        logger.error(f"Error accepting invitation: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error accepting invitation"
        )

# ============= GET INVITATION DETAILS =============

@router.get(
    "/invitations/{token}",
    summary="Get invitation details by token"
)
async def get_invitation_details(
    token: str,
    db: Session = Depends(get_db)
):
    """
    Get invitation details before acceptance

    **Path Parameters:**
    - token: Invitation token

    **Returns:**
    Invitation details including role and expiration
    """

    try:
        invitation = db.query(TeamInvitation).filter(
            TeamInvitation.token == token
        ).first()

        if not invitation:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Invitation not found"
            )

        # Check expiration
        is_expired = invitation.expires_at < datetime.utcnow()
        if is_expired:
            invitation.status = InvitationStatus.EXPIRED
            db.commit()

        return {
            "invitation_id": invitation.invitation_id,
            "email": invitation.email,
            "role": invitation.role.value,
            "status": invitation.status.value,
            "is_expired": is_expired,
            "expires_at": invitation.expires_at.strftime("%Y-%m-%d %H:%M:%S"),
            "message": invitation.message
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error retrieving invitation details: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error retrieving invitation details"
        )

# ============= REMOVE TEAM MEMBER OR REVOKE INVITATION =============

@router.delete(
    "/{member_id}",
    summary="Remove a team member or revoke an invitation"
)
async def remove_team_member(
    member_id: str,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    _: None = Depends(check_permission("team:manage"))
):
    """
    Remove a team member or revoke an invitation

    **Required Permission:** team:manage

    **Path Parameters:**
    - member_id: User ID or Invitation ID to remove/revoke

    **Response:** Removal confirmation
    """

    tenant_id = current_user["tenant_id"]

    try:
        # First check if it's a user
        user = db.query(User).filter(
            User.user_id == member_id,
            User.tenant_id == tenant_id
        ).first()

        if user:
            # Don't allow removing the last admin
            admin_count = db.query(User).filter(
                User.tenant_id == tenant_id,
                User.role == UserRole.TENANT_ADMIN
            ).count()

            if user.role == UserRole.TENANT_ADMIN and admin_count <= 1:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Cannot remove the last admin from the team"
                )

            # Deactivate instead of deleting
            user.is_active = False
            db.commit()

            logger.info(f"Team member removed: {member_id} from tenant {tenant_id}")

            return {
                "status": "removed",
                "user_id": member_id,
                "message": "Team member has been removed"
            }

        # Check if it's an invitation
        invitation = db.query(TeamInvitation).filter(
            TeamInvitation.invitation_id == member_id,
            TeamInvitation.tenant_id == tenant_id
        ).first()

        if invitation:
            # Delete the invitation completely (so it can be re-invited)
            db.delete(invitation)
            db.commit()

            logger.info(f"Invitation revoked and deleted: {invitation.email} from tenant {tenant_id}")

            return {
                "status": "revoked",
                "invitation_id": member_id,
                "message": "Invitation has been revoked"
            }

        # If neither user nor invitation found
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Team member or invitation not found"
        )

    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        logger.error(f"Error removing team member: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error removing team member"
        )

# ============= UPDATE TEAM MEMBER ROLE =============

@router.put(
    "/{user_id}/role",
    summary="Update team member role"
)
async def update_team_member_role(
    user_id: str,
    role_data: dict,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    _: None = Depends(check_permission("team:manage"))
):
    """
    Update a team member's role

    **Required Permission:** team:manage
    """

    tenant_id = current_user["tenant_id"]

    try:
        user = db.query(User).filter(
            User.user_id == user_id,
            User.tenant_id == tenant_id
        ).first()

        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Team member not found"
            )

        # Map role string to enum
        role_mapping = {
            "tenant_admin": UserRole.TENANT_ADMIN,
            "finance_manager": UserRole.FINANCE_MANAGER,
            "approver": UserRole.APPROVER,
            "accountant": UserRole.ACCOUNTANT,
            "viewer": UserRole.VIEWER,
        }

        new_role = role_mapping.get(role_data.get("role", "").lower())
        if not new_role:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid role"
            )

        user.role = new_role
        db.commit()

        logger.info(f"Team member role updated: {user_id}")

        return {
            "status": "updated",
            "user_id": user_id,
            "role": new_role.value,
            "message": "Role updated successfully"
        }

    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        logger.error(f"Error updating team member role: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error updating role"
        )

print("✓ Team endpoints loaded")
print("  - GET /team - Get team members (with invitation status)")
print("  - POST /team/invite - Invite team member (with token)")
print("  - POST /team/invitations/{token}/accept - Accept invitation")
print("  - GET /team/invitations/{token} - Get invitation details")
print("  - DELETE /team/{id} - Remove team member")
print("  - PUT /team/{id}/role - Update team member role")
