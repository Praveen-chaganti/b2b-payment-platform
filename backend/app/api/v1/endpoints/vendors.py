"""
app/api/v1/endpoints/vendors.py
HTTP endpoints for vendor management
"""

from fastapi import APIRouter, Depends, HTTPException, status, Query
from pydantic import BaseModel, EmailStr
from sqlalchemy.orm import Session
from datetime import datetime
import logging
import uuid

from app.db.database import get_db
from app.core.security import get_current_user, check_permission
from app.db.models import Vendor

logger = logging.getLogger(__name__)

# ============= Request Models =============

class VendorCreateRequest(BaseModel):
    vendor_name: str
    vendor_type: str = "supplier"
    email: EmailStr
    phone: str = ""
    contact_person: str = ""
    account_number: str = ""
    routing_number: str = ""
    bank_name: str = ""
    website: str = ""
    address: str = ""
    city: str = ""
    state: str = ""
    zip_code: str = ""
    country: str = "US"

class VendorUpdateRequest(BaseModel):
    vendor_name: str = None
    vendor_type: str = None
    email: EmailStr = None
    phone: str = None
    contact_person: str = None

# ============= Router =============

router = APIRouter(
    prefix="/vendors",
    tags=["Vendors"]
)

# ============= GET VENDORS =============

@router.get(
    "",
    summary="Get all vendors"
)
async def get_vendors(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    search: str = Query(None, description="Search by vendor name or email"),
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    _: None = Depends(check_permission("vendor:view"))
):
    """
    Get all vendors for the current tenant

    **Query Parameters:**
    - skip: Number of vendors to skip (pagination)
    - limit: Number of vendors to return (max 100)
    - search: Search vendors by name or email

    **Returns:**
    List of vendors with KYC status and compliance information
    """

    tenant_id = current_user["tenant_id"]

    try:
        # Build query
        query = db.query(Vendor).filter(
            Vendor.tenant_id == tenant_id
        )

        # Apply search filter
        if search:
            query = query.filter(
                (Vendor.vendor_name.ilike(f"%{search}%")) |
                (Vendor.email.ilike(f"%{search}%"))
            )

        # Get total count
        total = query.count()

        # Get vendors
        vendors = query.order_by(
            Vendor.created_at.desc()
        ).offset(skip).limit(limit).all()

        # Transform to response format
        vendor_list = []
        for vendor in vendors:
            vendor_obj = {
                "id": vendor.vendor_id,
                "name": vendor.vendor_name,
                "email": vendor.email,
                "phone": vendor.phone or "",
                "account": vendor.account_number or "N/A",
                "account_number": vendor.account_number or "",
                "routing_number": vendor.routing_number or "",
                "bank_name": vendor.bank_name or "",
                "contact_person": vendor.contact_person or "",
                "kyc_verified": vendor.kyc_verified or False,
                "whitelisted": vendor.is_whitelisted or False,
                "status": "Active" if vendor.is_active else "Inactive"
            }
            vendor_list.append(vendor_obj)

        logger.info(f"Vendors retrieved for tenant: {tenant_id}")

        return {
            "items": vendor_list,
            "total": total,
            "skip": skip,
            "limit": limit,
            "has_more": (skip + limit) < total
        }

    except Exception as e:
        logger.error(f"Error retrieving vendors: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error retrieving vendors"
        )

# ============= CREATE VENDOR =============

@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    summary="Create a new vendor"
)
async def create_vendor(
    vendor_data: VendorCreateRequest,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    _: None = Depends(check_permission("vendor:create"))
):
    """
    Create a new vendor

    **Required Permission:** vendor:create

    **Request:**
    ```json
    {
      "vendor_name": "Acme Corp",
      "vendor_type": "supplier",
      "email": "contact@acme.com",
      "phone": "555-1234",
      "contact_person": "John Doe",
      "account_number": "1234567890",
      "bank_name": "First National Bank"
    }
    ```

    **Response:** Created vendor with ID
    """

    tenant_id = current_user["tenant_id"]

    try:
        # Check if vendor already exists
        existing = db.query(Vendor).filter(
            Vendor.tenant_id == tenant_id,
            Vendor.vendor_name == vendor_data.vendor_name
        ).first()

        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Vendor already exists"
            )

        # Create vendor
        vendor_id = f"vnd_{uuid.uuid4().hex[:12]}"

        vendor = Vendor(
            vendor_id=vendor_id,
            tenant_id=tenant_id,
            vendor_name=vendor_data.vendor_name,
            vendor_type=vendor_data.vendor_type,
            email=vendor_data.email,
            phone=vendor_data.phone,
            contact_person=vendor_data.contact_person,
            account_number=vendor_data.account_number,
            routing_number=vendor_data.routing_number,
            bank_name=vendor_data.bank_name,
            website=vendor_data.website,
            address=vendor_data.address,
            city=vendor_data.city,
            state=vendor_data.state,
            zip_code=vendor_data.zip_code,
            country=vendor_data.country,
            kyc_verified=False,
            is_whitelisted=False,
            is_active=True,
            created_at=datetime.utcnow()
        )

        db.add(vendor)
        db.commit()

        logger.info(f"Vendor created: {vendor_id}")

        return {
            "status": "created",
            "vendor_id": vendor_id,
            "vendor_name": vendor_data.vendor_name,
            "message": "Vendor created successfully"
        }

    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        logger.error(f"Error creating vendor: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error creating vendor"
        )

# ============= GET VENDOR DETAILS =============

@router.get(
    "/{vendor_id}",
    summary="Get vendor details"
)
async def get_vendor(
    vendor_id: str,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    _: None = Depends(check_permission("vendor:view"))
):
    """
    Get details of a specific vendor

    **Required Permission:** vendor:view
    """

    tenant_id = current_user["tenant_id"]

    try:
        vendor = db.query(Vendor).filter(
            Vendor.vendor_id == vendor_id,
            Vendor.tenant_id == tenant_id
        ).first()

        if not vendor:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Vendor not found"
            )

        return {
            "id": vendor.vendor_id,
            "name": vendor.vendor_name,
            "type": vendor.vendor_type,
            "email": vendor.email,
            "phone": vendor.phone,
            "contact_person": vendor.contact_person,
            "account_number": vendor.account_number,
            "routing_number": vendor.routing_number,
            "bank_name": vendor.bank_name,
            "website": vendor.website,
            "address": vendor.address,
            "city": vendor.city,
            "state": vendor.state,
            "zip_code": vendor.zip_code,
            "country": vendor.country,
            "kyc_verified": vendor.kyc_verified,
            "whitelisted": vendor.is_whitelisted,
            "status": "Active" if vendor.is_active else "Inactive"
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error retrieving vendor: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error retrieving vendor"
        )

# ============= UPDATE VENDOR =============

@router.put(
    "/{vendor_id}",
    summary="Update vendor"
)
async def update_vendor(
    vendor_id: str,
    vendor_data: VendorUpdateRequest,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    _: None = Depends(check_permission("vendor:edit"))
):
    """
    Update vendor information

    **Required Permission:** vendor:edit
    """

    tenant_id = current_user["tenant_id"]

    try:
        vendor = db.query(Vendor).filter(
            Vendor.vendor_id == vendor_id,
            Vendor.tenant_id == tenant_id
        ).first()

        if not vendor:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Vendor not found"
            )

        # Update fields
        if vendor_data.vendor_name:
            vendor.vendor_name = vendor_data.vendor_name
        if vendor_data.vendor_type:
            vendor.vendor_type = vendor_data.vendor_type
        if vendor_data.email:
            vendor.email = vendor_data.email
        if vendor_data.phone:
            vendor.phone = vendor_data.phone
        if vendor_data.contact_person:
            vendor.contact_person = vendor_data.contact_person

        vendor.updated_at = datetime.utcnow()
        db.commit()

        logger.info(f"Vendor updated: {vendor_id}")

        return {
            "status": "updated",
            "vendor_id": vendor_id,
            "message": "Vendor updated successfully"
        }

    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        logger.error(f"Error updating vendor: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error updating vendor"
        )

# ============= DELETE VENDOR =============

@router.delete(
    "/{vendor_id}",
    summary="Delete vendor"
)
async def delete_vendor(
    vendor_id: str,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    _: None = Depends(check_permission("vendor:delete"))
):
    """
    Delete a vendor

    **Required Permission:** vendor:delete
    """

    tenant_id = current_user["tenant_id"]

    try:
        vendor = db.query(Vendor).filter(
            Vendor.vendor_id == vendor_id,
            Vendor.tenant_id == tenant_id
        ).first()

        if not vendor:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Vendor not found"
            )

        # Deactivate instead of deleting
        vendor.is_active = False
        db.commit()

        logger.info(f"Vendor deleted: {vendor_id}")

        return {
            "status": "deleted",
            "vendor_id": vendor_id,
            "message": "Vendor deleted successfully"
        }

    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        logger.error(f"Error deleting vendor: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error deleting vendor"
        )

print("✓ Vendor endpoints loaded")
print("  - GET /vendors - List vendors")
print("  - POST /vendors - Create vendor")
print("  - GET /vendors/{id} - Get vendor details")
print("  - PUT /vendors/{id} - Update vendor")
print("  - DELETE /vendors/{id} - Delete vendor")
