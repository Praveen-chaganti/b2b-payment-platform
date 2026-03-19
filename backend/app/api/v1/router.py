"""
app/api/v1/router.py
API router that aggregates all v1 endpoints
"""

from fastapi import APIRouter

# Import endpoint routers
from app.api.v1.endpoints.payments import router as payments_router
from app.api.v1.endpoints.auth import router as auth_router
from app.api.v1.endpoints.app_api_registration import router as registration_router
from app.api.v1.endpoints.dashboard import router as dashboard_router
from app.api.v1.endpoints.approvals import router as approvals_router
from app.api.v1.endpoints.approval_workflows import router as approval_workflows_router
from app.api.v1.endpoints.team import router as team_router
from app.api.v1.endpoints.vendors import router as vendors_router
from app.api.v1.endpoints.settings import router as settings_router
from app.api.v1.endpoints.mfa import router as mfa_router
from app.api.v1.endpoints.settlement import router as settlement_router
# from app.api.v1.endpoints.compliance import router as compliance_router

# ============= Create API Router =============

api_router = APIRouter()

# ============= Include all endpoint routers =============

# Authentication endpoints
api_router.include_router(auth_router)

# Registration endpoints
api_router.include_router(registration_router)

# Dashboard endpoints
api_router.include_router(dashboard_router)

# Payment endpoints
api_router.include_router(payments_router)

# Approval endpoints
api_router.include_router(approvals_router)

# Approval Workflows endpoints
api_router.include_router(approval_workflows_router)

# Team endpoints
api_router.include_router(team_router)

# Vendor endpoints
api_router.include_router(vendors_router)

# Settings endpoints
api_router.include_router(settings_router)

# MFA endpoints
api_router.include_router(mfa_router)

# Settlement endpoints
api_router.include_router(settlement_router)

# Compliance endpoints (when created)
# api_router.include_router(compliance_router)

print("✓ API Router configured")
print("  - Authentication endpoints included")
print("  - Registration endpoints included")
print("  - Dashboard endpoints included")
print("  - Payments endpoints included")
print("  - Approvals endpoints included")
print("  - Approval Workflows endpoints included")
print("  - Team endpoints included")
print("  - Vendors endpoints included")
print("  - Settings endpoints included")
print("  - MFA endpoints included")
print("  - Settlement endpoints included")
print("  - Ready for compliance endpoints")
