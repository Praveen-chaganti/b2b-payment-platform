"""
B2B Payment Platform - Multi-Tenant Architecture & RBAC
Comprehensive guide on how different businesses and user roles use the system
"""

# ============= Multi-Tenant Data Model =============

from enum import Enum
from typing import List, Dict
from datetime import datetime
from dataclasses import dataclass

# ============= Tenant (Organization/Company) =============

class TenantTier(Enum):
    STARTER = "starter"      # Small businesses, <$1M/month
    PROFESSIONAL = "pro"     # Mid-size, $1M-$10M/month
    ENTERPRISE = "enterprise" # Large corps, >$10M/month

@dataclass
class Tenant:
    """Represents a single business/organization using the platform"""
    tenant_id: str                          # Unique identifier (e.g., "tenant_acme_001")
    company_name: str                       # e.g., "ACME Corporation"
    company_type: str                       # "manufacturing", "fintech", "retail", etc.
    
    # Tier & Limits
    tier: TenantTier
    max_daily_volume: float                 # Max amount per day ($)
    max_transaction_amount: float           # Max per transaction ($)
    max_users: int                          # Number of allowed users
    max_api_keys: int
    
    # Features
    enabled_features: List[str]             # ["ach", "wire", "rtp", "international", "recurring"]
    payment_types_allowed: List[str]
    
    # Approval Rules
    auto_approval_threshold: float          # Auto-approve below this amount
    approval_levels_required: Dict          # Amount ranges to approval levels
    
    # Compliance
    kyc_verified: bool
    aml_enabled: bool
    sanctions_screening_enabled: bool
    
    # Branding
    logo_url: str
    primary_color: str
    custom_domain: str                      # e.g., "pay.acmecorp.com"
    
    # API Access
    api_enabled: bool
    webhook_enabled: bool
    
    # Data
    created_at: datetime
    updated_at: datetime
    is_active: bool


# ============= User Roles & Permissions =============

class UserRole(Enum):
    TENANT_ADMIN = "tenant_admin"           # Full control of organization
    FINANCE_MANAGER = "finance_manager"     # Create & manage payments
    APPROVER = "approver"                   # Approve payments
    DIRECTOR = "director"                   # High-level approvals
    CFO = "cfo"                            # Executive level, all access
    ACCOUNTANT = "accountant"               # View & reporting only
    AUDITOR = "auditor"                    # Read-only compliance
    VENDOR_MANAGER = "vendor_manager"       # Manage vendor list
    API_USER = "api_user"                  # Programmatic access
    VIEWER = "viewer"                      # Read-only access


class Permission(Enum):
    # Payment Operations
    PAYMENT_CREATE = "payment:create"
    PAYMENT_VIEW = "payment:view"
    PAYMENT_EDIT = "payment:edit"
    PAYMENT_CANCEL = "payment:cancel"
    PAYMENT_BULK_UPLOAD = "payment:bulk_upload"
    
    # Approvals
    APPROVAL_VIEW = "approval:view"
    APPROVAL_APPROVE = "approval:approve"
    APPROVAL_REJECT = "approval:reject"
    APPROVAL_OVERRIDE = "approval:override"
    
    # Compliance
    COMPLIANCE_VIEW = "compliance:view"
    COMPLIANCE_MANAGE = "compliance:manage"
    
    # Vendor Management
    VENDOR_VIEW = "vendor:view"
    VENDOR_CREATE = "vendor:create"
    VENDOR_EDIT = "vendor:edit"
    VENDOR_DELETE = "vendor:delete"
    
    # Reporting
    REPORT_VIEW = "report:view"
    REPORT_EXPORT = "report:export"
    REPORT_ANALYTICS = "report:analytics"
    
    # Tenant Settings
    SETTINGS_VIEW = "settings:view"
    SETTINGS_EDIT = "settings:edit"
    SETTINGS_BILLING = "settings:billing"
    SETTINGS_USERS = "settings:users"
    SETTINGS_INTEGRATIONS = "settings:integrations"
    
    # Audit
    AUDIT_VIEW = "audit:view"


# Role-Permission Mapping
ROLE_PERMISSIONS = {
    UserRole.TENANT_ADMIN: [
        # Full access to everything
        Permission.PAYMENT_CREATE, Permission.PAYMENT_VIEW, Permission.PAYMENT_EDIT, 
        Permission.PAYMENT_CANCEL, Permission.PAYMENT_BULK_UPLOAD,
        Permission.APPROVAL_VIEW, Permission.APPROVAL_APPROVE, Permission.APPROVAL_REJECT,
        Permission.APPROVAL_OVERRIDE,
        Permission.COMPLIANCE_VIEW, Permission.COMPLIANCE_MANAGE,
        Permission.VENDOR_VIEW, Permission.VENDOR_CREATE, Permission.VENDOR_EDIT, 
        Permission.VENDOR_DELETE,
        Permission.REPORT_VIEW, Permission.REPORT_EXPORT, Permission.REPORT_ANALYTICS,
        Permission.SETTINGS_VIEW, Permission.SETTINGS_EDIT, Permission.SETTINGS_BILLING,
        Permission.SETTINGS_USERS, Permission.SETTINGS_INTEGRATIONS,
        Permission.AUDIT_VIEW,
    ],
    
    UserRole.CFO: [
        # Executive access - all operational + strategic
        Permission.PAYMENT_VIEW, Permission.PAYMENT_CREATE,
        Permission.APPROVAL_VIEW, Permission.APPROVAL_APPROVE, Permission.APPROVAL_OVERRIDE,
        Permission.COMPLIANCE_VIEW,
        Permission.VENDOR_VIEW,
        Permission.REPORT_VIEW, Permission.REPORT_EXPORT, Permission.REPORT_ANALYTICS,
        Permission.SETTINGS_VIEW,
        Permission.AUDIT_VIEW,
    ],
    
    UserRole.FINANCE_MANAGER: [
        # Create and manage payments
        Permission.PAYMENT_CREATE, Permission.PAYMENT_VIEW, Permission.PAYMENT_EDIT,
        Permission.PAYMENT_BULK_UPLOAD,
        Permission.APPROVAL_VIEW,
        Permission.VENDOR_VIEW, Permission.VENDOR_CREATE,
        Permission.REPORT_VIEW, Permission.REPORT_EXPORT,
    ],
    
    UserRole.APPROVER: [
        # Review and approve payments
        Permission.PAYMENT_VIEW,
        Permission.APPROVAL_VIEW, Permission.APPROVAL_APPROVE, Permission.APPROVAL_REJECT,
        Permission.COMPLIANCE_VIEW,
        Permission.VENDOR_VIEW,
        Permission.REPORT_VIEW,
    ],
    
    UserRole.DIRECTOR: [
        # High-level approvals
        Permission.PAYMENT_VIEW,
        Permission.APPROVAL_VIEW, Permission.APPROVAL_APPROVE, Permission.APPROVAL_REJECT,
        Permission.COMPLIANCE_VIEW,
        Permission.VENDOR_VIEW,
        Permission.REPORT_VIEW, Permission.REPORT_ANALYTICS,
    ],
    
    UserRole.ACCOUNTANT: [
        # View and reporting only
        Permission.PAYMENT_VIEW,
        Permission.REPORT_VIEW, Permission.REPORT_EXPORT,
        Permission.VENDOR_VIEW,
    ],
    
    UserRole.AUDITOR: [
        # Read-only compliance
        Permission.PAYMENT_VIEW,
        Permission.COMPLIANCE_VIEW,
        Permission.REPORT_VIEW,
        Permission.AUDIT_VIEW,
    ],
    
    UserRole.VENDOR_MANAGER: [
        # Manage vendors only
        Permission.VENDOR_VIEW, Permission.VENDOR_CREATE, Permission.VENDOR_EDIT,
        Permission.PAYMENT_VIEW,
    ],
    
    UserRole.API_USER: [
        # Programmatic access to payment APIs
        Permission.PAYMENT_CREATE, Permission.PAYMENT_VIEW,
    ],
    
    UserRole.VIEWER: [
        # Read-only access
        Permission.PAYMENT_VIEW,
        Permission.VENDOR_VIEW,
        Permission.REPORT_VIEW,
    ],
}


# ============= User & Team Management =============

@dataclass
class User:
    """User within a tenant"""
    user_id: str
    tenant_id: str                          # Which organization they belong to
    email: str
    full_name: str
    role: UserRole
    
    # Team Assignment
    team_id: str                            # Optional team within organization
    
    # Approval Limits
    approval_limit: float                   # Max amount they can approve
    approval_level: int                     # 1=Manager, 2=Director, 3=VP, 4=CFO
    
    # Status
    is_active: bool
    is_mfa_enabled: bool
    last_login: datetime
    
    # Metadata
    department: str                         # "Finance", "Operations", etc.
    created_at: datetime


@dataclass
class Team:
    """Teams within an organization (e.g., AP team, Treasury team)"""
    team_id: str
    tenant_id: str
    team_name: str                          # "Accounts Payable", "Treasury"
    description: str
    
    members: List[str]                      # User IDs
    approval_roles: List[UserRole]          # Roles in this team
    
    # Team Settings
    auto_approval_threshold: float          # Team-level thresholds
    requires_dual_approval: bool
    created_at: datetime


# ============= Access Control System =============

class AccessControlService:
    """Manages RBAC for multi-tenant system"""
    
    def __init__(self):
        self.role_permissions = ROLE_PERMISSIONS
    
    def check_permission(self, user: User, permission: Permission) -> bool:
        """Check if user has permission"""
        user_permissions = self.role_permissions.get(user.role, [])
        return permission in user_permissions
    
    def enforce_permission(self, user: User, permission: Permission, resource_id: str):
        """Enforce permission, raise error if denied"""
        if not self.check_permission(user, permission):
            raise PermissionError(
                f"User {user.email} lacks permission: {permission.value}"
            )
    
    def get_tenant_scope(self, user: User) -> Dict:
        """Get data scope for user (ensure tenant isolation)"""
        return {
            "tenant_id": user.tenant_id,
            "user_id": user.user_id,
            "team_id": user.team_id
        }
    
    def filter_by_tenant(self, query, user: User):
        """Automatically filter queries to user's tenant"""
        return query.filter(tenant_id=user.tenant_id)


# ============= Database Query Examples =============

"""
Multi-Tenant Data Isolation Strategy:

1. TENANT ISOLATION (Critical)
   - Every table has tenant_id field
   - All queries automatically filtered by tenant_id
   - Database views/RLS enforce at DB level

2. ROW-LEVEL SECURITY
   - Users can only see data for their tenant
   - Even direct DB queries return only tenant data

3. QUERY PATTERN
   # ❌ WRONG - No tenant isolation
   payments = db.query(Payment).all()
   
   # ✅ RIGHT - Tenant filtered
   payments = db.query(Payment).filter(
       Payment.tenant_id == current_user.tenant_id
   ).all()

4. AUTOMATIC FILTERING
   # Use decorator/middleware
   @enforce_tenant_isolation
   def get_payments(user: User):
       # Automatically adds tenant filter
       return db.query(Payment).all()
"""


# ============= Approval Workflows by Organization Type =============

class ApprovalWorkflowConfig:
    """Different approval workflows for different organization types"""
    
    # Small Business (Startup)
    STARTUP_WORKFLOW = {
        "name": "Startup (Simple)",
        "auto_approve_threshold": 5000,     # Auto-approve < $5k
        "rules": [
            {"amount_min": 0, "amount_max": 5000, "approvers": 0, "auto": True},
            {"amount_min": 5001, "amount_max": 25000, "approvers": 1, "roles": ["finance_manager"]},
            {"amount_min": 25001, "amount_max": 100000, "approvers": 1, "roles": ["cfo"]},
            {"amount_min": 100001, "amount_max": float('inf'), "approvers": 2, "roles": ["cfo", "tenant_admin"]},
        ]
    }
    
    # Mid-Size Company
    MIDSIZE_WORKFLOW = {
        "name": "Mid-Size (Standard)",
        "auto_approve_threshold": 2500,
        "rules": [
            {"amount_min": 0, "amount_max": 2500, "approvers": 0, "auto": True},
            {"amount_min": 2501, "amount_max": 10000, "approvers": 1, "roles": ["approver"]},
            {"amount_min": 10001, "amount_max": 50000, "approvers": 1, "roles": ["director"]},
            {"amount_min": 50001, "amount_max": 250000, "approvers": 2, "roles": ["director", "cfo"]},
            {"amount_min": 250001, "amount_max": float('inf'), "approvers": 3, "roles": ["director", "cfo", "tenant_admin"]},
        ]
    }
    
    # Enterprise (Large Corporation)
    ENTERPRISE_WORKFLOW = {
        "name": "Enterprise (Complex)",
        "auto_approve_threshold": 0,        # No auto-approval
        "rules": [
            {"amount_min": 0, "amount_max": 5000, "approvers": 1, "roles": ["finance_manager"]},
            {"amount_min": 5001, "amount_max": 25000, "approvers": 1, "roles": ["approver"]},
            {"amount_min": 25001, "amount_max": 100000, "approvers": 2, "roles": ["director", "approver"]},
            {"amount_min": 100001, "amount_max": 500000, "approvers": 2, "roles": ["director", "cfo"]},
            {"amount_min": 500001, "amount_max": float('inf'), "approvers": 3, "roles": ["cfo", "director", "tenant_admin"]},
        ]
    }
    
    # Fintech/Payment Company
    FINTECH_WORKFLOW = {
        "name": "Fintech (High Volume)",
        "auto_approve_threshold": 10000,
        "rules": [
            {"amount_min": 0, "amount_max": 10000, "approvers": 0, "auto": True},
            {"amount_min": 10001, "amount_max": 100000, "approvers": 1, "roles": ["approver"]},
            {"amount_min": 100001, "amount_max": 1000000, "approvers": 1, "roles": ["director"]},
            {"amount_min": 1000001, "amount_max": float('inf'), "approvers": 2, "roles": ["director", "cfo"]},
        ]
    }


# ============= Different Scenarios by Business Type =============

"""
SCENARIO 1: SMALL STARTUP (10 employees)
────────────────────────────────────────────

Organization: TechStartup Inc
Tier: STARTER
Features: ACH, basic Wire
Max Daily Volume: $500,000

Users:
1. Sarah (CEO/Owner)
   - Role: TENANT_ADMIN
   - Approval Limit: Unlimited
   - Can: Everything
   - Typical Action: Reviews high-value payments, sets policies

2. John (Finance Manager)
   - Role: FINANCE_MANAGER
   - Approval Limit: $25,000
   - Can: Create payments, view approvals, export reports
   - Typical Action: Creates payments <$25k, gets approval for larger ones
   - Approval Queue: None (Sarah is only approver)

3. Alice (Bookkeeper)
   - Role: ACCOUNTANT
   - Approval Limit: $0
   - Can: View payments, export reports
   - Typical Action: Reconciles payments, sends reports to accountant

Dashboard Views:
- Sarah: Full dashboard + analytics + settings
- John: Dashboard + create payment form
- Alice: Read-only dashboard + reports only

Approval Flow:
<$5k → AUTO-APPROVED by system
$5k-$25k → John creates, Sarah approves
>$25k → John creates, Sarah approves (manual review for risk)


SCENARIO 2: MID-SIZE COMPANY (100 employees)
────────────────────────────────────────────

Organization: Manufacturing Corp
Tier: PROFESSIONAL
Features: ACH, Wire, RTP
Max Daily Volume: $2,000,000

Users:
1. Michael (CFO)
   - Role: CFO
   - Approval Limit: $500,000
   - Can: Everything except tenant settings
   - Typical Action: Approves payments >$50k, sets approval policies

2. Jennifer (AP Manager)
   - Role: FINANCE_MANAGER
   - Approval Limit: $10,000
   - Can: Create payments, bulk upload, view reports
   - Typical Action: Creates payments, manages vendors
   - Team: Accounts Payable

3. Tom (AP Coordinator)
   - Role: FINANCE_MANAGER
   - Approval Limit: $10,000
   - Can: Create payments, view reports
   - Typical Action: Creates small payments
   - Team: Accounts Payable

4. Robert (Controller)
   - Role: DIRECTOR
   - Approval Limit: $100,000
   - Can: Approve payments, view compliance
   - Typical Action: Reviews and approves $10k-$100k payments
   - Team: Finance

5. Priya (External Auditor)
   - Role: AUDITOR
   - Approval Limit: $0
   - Can: View payments, compliance checks, audit reports
   - Typical Action: Quarterly audits, compliance verification

6. David (Treasury Manager)
   - Role: VENDOR_MANAGER
   - Approval Limit: $0
   - Can: Manage vendors only
   - Typical Action: Adds/updates vendor payment info

Dashboard Views:
- Michael (CFO): Executive dashboard + all approvals
- Jennifer (AP Manager): AP dashboard + create/bulk + team views
- Tom (AP Coordinator): Limited dashboard + create form
- Robert (Controller): Approval queue + compliance
- Priya (Auditor): Audit trail + compliance only
- David (Treasury): Vendor management only

Approval Flow:
<$2.5k → AUTO-APPROVED
$2.5k-$10k → Jennifer (AP Manager) or Tom reviews
$10k-$50k → Robert (Controller) approves
$50k-$250k → Michael (CFO) approves
>$250k → Michael + Board approval (multi-sign)


SCENARIO 3: LARGE ENTERPRISE (1000+ employees)
─────────────────────────────────────────────

Organization: Global Bank Corp
Tier: ENTERPRISE
Features: ACH, Wire, RTP, International, Custom
Max Daily Volume: $100,000,000

Teams:
1. ACCOUNTS PAYABLE TEAM (20 people)
   - Lead: Susan (FINANCE_MANAGER) - $50k limit
   - Members: 15 coordinators (FINANCE_MANAGER) - $10k limit each
   - Can: Create payments, bulk upload vendors

2. APPROVAL TEAM (8 people)
   - Lead: Robert (DIRECTOR) - $500k limit
   - Members: 7 approvers (APPROVER) - $100k limit each
   - Can: Only approve payments in their limit range

3. TREASURY TEAM (5 people)
   - Lead: Michael (CFO) - Unlimited
   - Members: 4 treasury specialists (DIRECTOR) - $250k limit each
   - Can: Strategic payments, forex, complex transfers

4. COMPLIANCE TEAM (6 people)
   - Lead: Lisa (COMPLIANCE_MANAGER)
   - Monitors all payments
   - Can: Flag risky payments, escalate

5. AUDIT & INTERNAL CONTROL (4 people)
   - Lead: James (AUDITOR) - Read-only
   - Can: View all payments, export audit reports

6. INTEGRATION TEAM (3 people)
   - API Users with programmatic access
   - Can: Create payments via API with API key

Users Dashboard Views:
- Michael (CFO): Executive dashboard + all data
- Robert (Director): Approval queue (filtered by approval limit)
- Susan (AP Manager): Create + manage team
- Coordinators: Simple create form only
- Approvers: Approval queue (filtered by limit)
- Auditors: Read-only audit trail
- API Users: No UI (API only)

Approval Flow:
<$5k → AUTO-APPROVED
$5k-$25k → Approver (1 approval)
$25k-$100k → Approver (1 approval)
$100k-$500k → Director + Approver (2 approvals)
$500k+ → CFO + Director (2+ approvals)

Special Rules:
- International transfers: Compliance review required
- Velocity check: Daily > $10M triggers fraud team review
- New vendors: Compliance team must approve first
- Weekend/holiday: Higher approval threshold
- High-risk countries: CFO approval required


SCENARIO 4: FINTECH COMPANY (50 employees)
──────────────────────────────────────────

Organization: PaymentFlow Inc
Tier: PROFESSIONAL
Features: ACH, Wire, RTP, International
Max Daily Volume: $50,000,000
High-volume, automated processing

Users:
1. Alex (CEO/Founder)
   - Role: TENANT_ADMIN
   - Approval Limit: Unlimited
   - Focuses on business strategy

2. Sarah (VP Operations)
   - Role: CFO
   - Approval Limit: $5,000,000
   - Reviews high-value payments

3. API Integration Team (3 developers)
   - Role: API_USER
   - Create payments programmatically
   - Typical: 10,000+ payments/day via API

4. Manual Review Team (5 people)
   - Role: APPROVER
   - Approval Limit: $500,000
   - Reviews flagged/high-risk payments

5. Compliance Officer
   - Role: COMPLIANCE_MANAGER
   - Manages KYC, AML, sanctions

Special Features:
- High volume: Most payments auto-approved
- Risk-based routing: Fraud scoring on each payment
- Webhook integration: Customer notifications
- Custom reporting: Real-time dashboards

Unique Workflow:
1. Customer initiates payment via API
2. System auto-checks compliance
3. If high-risk (AML flag, sanction match):
   - Routes to Compliance Officer
   - Review + approval/rejection
4. If normal risk:
   - Auto-approved if < $10M
   - Manual review if > $10M
5. Settlement happens in batches


SCENARIO 5: GOVERNMENT/PUBLIC SECTOR
────────────────────────────────────

Organization: State Treasury Department
Tier: ENTERPRISE
Special Requirements: Audit trails, compliance, transparency

Users:
1. State Treasurer
   - Role: TENANT_ADMIN
   - Unlimited approval

2. Assistant Treasurer (2)
   - Role: DIRECTOR
   - $1M+ limits

3. Division Heads (5)
   - Role: FINANCE_MANAGER
   - Create payments for their division

4. Comptroller
   - Role: AUDITOR
   - Full audit access

5. Legislative Auditor (External)
   - Role: AUDITOR (limited to public funds)
   - Can access only non-sensitive data

Special Rules:
- All payments require 2+ approvals (segregation of duties)
- Detailed audit trail for every action
- Full transaction history export capability
- No delegation of approval authority
- Quarterly compliance certification
"""


# ============= Implementation: Tenant Isolation in Code =============

class TenantIsolationMiddleware:
    """Middleware to enforce tenant isolation on every request"""
    
    def __init__(self, app):
        self.app = app
    
    def __call__(self, request):
        # Extract tenant from JWT token or subdomain
        tenant_id = self._extract_tenant_id(request)
        
        # Store in request context
        request.tenant_id = tenant_id
        request.user.tenant_id = tenant_id
        
        # Call next middleware
        response = self.app(request)
        return response
    
    def _extract_tenant_id(self, request):
        """Extract tenant from token or subdomain"""
        # Option 1: From JWT token
        token = request.headers.get('Authorization', '').replace('Bearer ', '')
        if token:
            payload = jwt.decode(token, options={"verify_signature": False})
            return payload.get('tenant_id')
        
        # Option 2: From subdomain (subdomain.paymentplatform.com)
        host = request.headers.get('Host', '')
        if host and '.' in host:
            subdomain = host.split('.')[0]
            if subdomain not in ['api', 'www', 'admin']:
                return f"tenant_{subdomain}"
        
        return None


class DatabaseQueryBuilder:
    """Automatically enforce tenant filtering"""
    
    def __init__(self, session, user: User):
        self.session = session
        self.user = user
    
    def payments(self):
        """Get payments - automatically filtered by tenant"""
        return self.session.query(Payment).filter(
            Payment.tenant_id == self.user.tenant_id
        )
    
    def approvals(self):
        """Get approvals - filtered by user's approval level"""
        return self.session.query(Approval).filter(
            Approval.tenant_id == self.user.tenant_id,
            Approval.approval_level <= self.user.approval_level
        )
    
    def vendors(self):
        """Get vendors - filtered by team (if assigned)"""
        query = self.session.query(Vendor).filter(
            Vendor.tenant_id == self.user.tenant_id
        )
        if self.user.team_id:
            query = query.filter(Vendor.team_id == self.user.team_id)
        return query


# ============= API Endpoint with RBAC Example =============

from fastapi import FastAPI, Depends, HTTPException
from functools import wraps

app = FastAPI()

async def get_current_user(request) -> User:
    """Extract and validate user from JWT"""
    # ... JWT validation logic
    pass

def require_permission(permission: Permission):
    """Decorator to enforce permission"""
    def decorator(func):
        async def wrapper(*args, user: User = Depends(get_current_user), **kwargs):
            access_control = AccessControlService()
            if not access_control.check_permission(user, permission):
                raise HTTPException(
                    status_code=403,
                    detail=f"Permission denied: {permission.value}"
                )
            return await func(*args, user=user, **kwargs)
        return wrapper
    return decorator


@app.post("/payments")
@require_permission(Permission.PAYMENT_CREATE)
async def create_payment(payment_data: dict, user: User = Depends(get_current_user)):
    """Create payment - only accessible to users with PAYMENT_CREATE permission"""
    
    # Automatically enforce tenant isolation
    payment_data['tenant_id'] = user.tenant_id
    
    # Check user's approval limit
    if payment_data['amount'] > user.approval_limit and user.role != UserRole.TENANT_ADMIN:
        raise HTTPException(
            status_code=400,
            detail=f"Amount exceeds your approval limit of ${user.approval_limit}"
        )
    
    # Create payment
    payment = Payment(**payment_data)
    db.add(payment)
    db.commit()
    
    return {"transaction_id": payment.id, "status": "pending"}


@app.get("/approvals")
@require_permission(Permission.APPROVAL_VIEW)
async def get_pending_approvals(user: User = Depends(get_current_user)):
    """Get pending approvals - filtered by user's role and tenant"""
    
    query_builder = DatabaseQueryBuilder(db, user)
    approvals = query_builder.approvals().all()
    
    return approvals


@app.post("/approvals/{approval_id}/decision")
@require_permission(Permission.APPROVAL_APPROVE)
async def approve_payment(approval_id: str, decision: str, 
                         user: User = Depends(get_current_user)):
    """Approve/reject payment - only for assigned approvers"""
    
    approval = db.query(Approval).filter(
        Approval.id == approval_id,
        Approval.tenant_id == user.tenant_id  # Tenant isolation
    ).first()
    
    if not approval:
        raise HTTPException(status_code=404, detail="Approval not found")
    
    if approval.approval_level > user.approval_level:
        raise HTTPException(
            status_code=403,
            detail="You cannot approve payments at this level"
        )
    
    approval.decision = decision
    approval.approved_by = user.user_id
    approval.approved_at = datetime.now()
    
    db.commit()
    return {"status": "success"}


@app.get("/reports")
@require_permission(Permission.REPORT_VIEW)
async def get_reports(report_type: str, user: User = Depends(get_current_user)):
    """Get reports - only show user's tenant data"""
    
    if report_type == "daily_summary":
        return generate_daily_summary(user.tenant_id)
    elif report_type == "compliance":
        return generate_compliance_report(user.tenant_id)
    else:
        raise HTTPException(status_code=400, detail="Invalid report type")


print("✓ Multi-tenant architecture and RBAC system loaded")
