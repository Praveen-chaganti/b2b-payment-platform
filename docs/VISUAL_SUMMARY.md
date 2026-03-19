/**
 * VISUAL SUMMARY: Multi-Tenant B2B Payment Platform
 * How Different Businesses & Roles Interact
 */

// ============= VISUAL: Platform Architecture =============

/*
┌─────────────────────────────────────────────────────────────┐
│                  PaymentFlow Platform (1 Code Base)          │
│                    (Same API, Same DB, Same Backend)         │
└─────────────────────────────────────────────────────────────┘
                              │
                 ┌────────────┼────────────┐
                 │            │            │
         ┌───────▼──────┐ ┌──▼────────┐ ┌──▼────────────┐
         │ TechStartup  │ │Manuf.Corp │ │Global Bank    │
         │ Tier: BASIC  │ │ Tier: PRO │ │ Tier: ENTER.  │
         │              │ │           │ │               │
         └───────┬──────┘ └──┬────────┘ └──┬────────────┘
                 │           │             │
         ┌───────┴─┬─────┐ ┌─┴──┬──┬────┬─┴──────────┬──┐
         │         │     │ │    │  │    │            │  │
      Sarah    John   Alice Jen Robert Michael   20+People
      (CEO)   (Fin)  (Acc) (Mgr)(Dir) (CFO)
        │       │       │    │   │      │         │   │
        │       │       │    │   │      │         │   │
    ┌───┴────┬──┴───────┴─┬──┴───┴──┬───┴──┬──────┴─┬─┴────┐
    │ Admin  │ Manager    │Approver │Acct  │Auditor │Others│
    │ View   │ View       │ View    │View  │ View   │      │
    │        │            │         │      │        │      │
    │✓All    │✓Create     │✓Approve │✓View │✓View  │Role  │
    │✓Approve│✓Manage     │✓Review  │✓Exp  │✓Audit │bases │
    │✓Config │✓Upload     │✓Escalate│✓Rec  │✓Trail │perms │
    │✓Users  │            │         │      │       │      │
    └────────┴────────────┴─────────┴──────┴───────┴──────┘


KEY PRINCIPLE: SAME PLATFORM, DIFFERENT VIEWS
─────────────────────────────────────────────

All companies use:
✓ Same backend API
✓ Same database (with isolation)
✓ Same security infrastructure
✓ Same payment processing engine

But each user sees:
✓ Different dashboard (role-based)
✓ Different features (tier-based)
✓ Different data (tenant-isolated)
✓ Different permissions (RBAC)
*/

// ============= TABLE: What Each Person Sees =============

/*
PAYMENT: $50,000 to Supplier ABC

Sarah (CEO/Admin)
├─ Full transaction details
├─ Approver chain
├─ Compliance check results
├─ Audit trail
├─ Settlement confirmation
├─ All metadata
└─ Can: Edit, Cancel, Override, View Everything

Jennifer (AP Manager)
├─ Payment status
├─ Approval progress
├─ Who approved it
├─ When it will settle
├─ Duplicate option
└─ Can: Create, View, Duplicate, Edit (before approval)

Robert (Director)
├─ Vendor name & amount
├─ Risk score
├─ Compliance status
├─ Approver decision form
└─ Can: Approve, Reject, Add notes

Alice (Accountant)
├─ Basic info (vendor, amount)
├─ Settlement status
├─ Bank reference (when settled)
└─ Can: View, Export to Excel, Reconcile

James (Auditor)
├─ Full transaction details
├─ Complete approval chain
├─ All compliance checks
├─ Audit trail with timestamps
├─ Who did what and when
├─ Settlement confirmation
└─ Can: View, Export audit sample, Verify


SAME PAYMENT → 5 DIFFERENT VIEWS
*/

// ============= DIAGRAM: Data Isolation =============

/*
DATABASE (PostgreSQL with Row-Level Security):
────────────────────────────────────────────

┌─ Transactions Table
│  ├─ TXN-001 | tenant_id: startup_001 | amount: $5,000 | ✓ Sarah can see
│  ├─ TXN-002 | tenant_id: mfg_002    | amount: $50,000| ✓ Jennifer can see
│  ├─ TXN-003 | tenant_id: bank_003   | amount: $5M    | ✓ Michael can see
│  └─ TXN-004 | tenant_id: startup_001| amount: $3,000 | ✓ Sarah can see
│
├─ Sarah's Query:
│  SELECT * FROM transactions WHERE tenant_id = 'startup_001'
│  → Returns: TXN-001, TXN-004 only
│
├─ Jennifer's Query:
│  SELECT * FROM transactions WHERE tenant_id = 'mfg_002'
│  → Returns: TXN-002 only
│
└─ Michael's Query:
   SELECT * FROM transactions WHERE tenant_id = 'bank_003'
   → Returns: TXN-003 only

SECURITY: Even if Sarah hacks the API and tries:
SELECT * FROM transactions
→ Database RLS returns only: tenant_id = 'startup_001'
→ She CANNOT see TXN-002 or TXN-003
*/

// ============= CHART: Feature Matrix by Tier =============

/*
                    STARTER      PROFESSIONAL    ENTERPRISE
                    ($99/mo)     ($299/mo)       (Custom)
────────────────────────────────────────────────────────────
Payment Types       
├─ ACH              ✓            ✓               ✓
├─ Wire             ✓            ✓               ✓
├─ RTP              ❌           ✓               ✓
├─ International    ❌           ❌              ✓
└─ Card             ❌           ❌              ✓

Users               5            20              Unlimited
Approval Levels     1            3               5+
API Requests/min    0            100             Unlimited
Webhooks            0            5               Unlimited

AML Screening       ✓ Basic      ✓ Advanced      ✓ Full
Sanctions Checks    ❌           ✓               ✓
Fraud Detection     ❌           ✓ ML            ✓ Advanced

Dashboard          Simple        Full            Executive
Reports            Basic         Detailed        Custom
Support            Email         Phone           24/7 + Dedicated

Perfect For:
- Tech Startup      ✓ Startup with  ✓ Mid-size with ✓ Enterprise with
  Pre-seed, 10      1-3 AP people   multiple teams  multiple regions
  people, $50k/mo   $500k-5M/mo     $5M-500M/mo     $500M+/mo
*/

// ============= FLOW: Same Payment, Different Workflows =============

/*
$50,000 PAYMENT IN MANUFACTURING CORP:

Timeline: Morning 10:00 AM → Afternoon 2:15 PM

10:00 AM
┌──────────────────────┐
│ Jennifer (AP Manager)│
│ Creates payment      │
│ Fills in form        │
│ Clicks "Submit"      │
│                      │
│ Dashboard: "Awaiting │
│ Approval"            │
└──────────────────────┘
         ↓
10:02 AM
┌──────────────────────┐
│ System Checks        │
│ ✓ Validation OK      │
│ ✓ KYC verified       │
│ ✓ AML passed         │
│ ✓ Sanctions clear    │
│ ✓ Routing: Wire      │
└──────────────────────┘
         ↓
10:05 AM
┌──────────────────────┐
│ Robert (Director)    │
│ Sees approval queue  │
│ Reviews payment      │
│ Approves it          │
│                      │
│ Dashboard updates    │
└──────────────────────┘
         ↓
10:06 AM
┌──────────────────────┐
│ Wire Network         │
│ Submits payment      │
│ Status: Processing   │
└──────────────────────┘
         ↓
2:15 PM
┌──────────────────────┐
│ Settlement Confirmed │
│ Status: SETTLED ✓    │
│ Reference: WIRE-001  │
└──────────────────────┘

WHO SEES WHAT AT EACH STAGE:
──────────────────────────

Jennifer:
├─ 10:00: Created (✓ shows in her "My Payments")
├─ 10:05: Approved (✓ status updates)
├─ 10:06: Processing (✓ shows expected settlement)
└─ 2:15: Settled (✓ green checkmark)

Robert:
├─ 10:02: Alert "1 awaiting approval"
├─ 10:05: Reviewed and approved it
└─ 2:15: Sees in "Recent Approvals" metrics

Alice (Accountant):
├─ 2:15: Only sees SETTLED payments
├─ 2:16: Reconciles with bank statement
└─ 3:00: Exports to accounting system

Michael (CFO):
├─ 10:05: Notification (optional, below his level)
├─ Dashboard: Shows in "Recent approvals by directors"
└─ No action needed (Robert approved within limit)

James (Auditor - next week):
├─ Reviews full trail
├─ Verifies: Creation → Approval → Settlement
├─ Confirms: Authorization, Compliance, Bank match
└─ Signs off: AUDIT COMPLIANT ✓
*/

// ============= DECISION TREE: What Can Each Role Do? =============

/*
User Logs In
     │
     ├─ Is this person a TENANT_ADMIN?
     │   YES → Show: EVERYTHING
     │         Can: Create, Approve, Configure, Manage Users
     │         Dashboard: Executive (all widgets)
     │
     ├─ Is this person a FINANCE_MANAGER?
     │   YES → Show: Create & View (own team only)
     │         Can: Create, Edit pre-approval, Bulk upload
     │         Cannot: Approve, Configure
     │         Dashboard: Operational (create button prominent)
     │
     ├─ Is this person a DIRECTOR?
     │   YES → Show: Approval Queue (filtered by amount limit)
     │         Can: Approve up to $500k, Escalate, Reject
     │         Cannot: Create, Configure
     │         Dashboard: Approval-focused (queue is main section)
     │
     ├─ Is this person an ACCOUNTANT?
     │   YES → Show: Settled Payments Only (read-only)
     │         Can: View, Export, Reconcile
     │         Cannot: Create, Approve, Edit
     │         Dashboard: Reporting (export buttons)
     │
     ├─ Is this person an AUDITOR?
     │   YES → Show: Full Audit Trail
     │         Can: View everything, Export samples
     │         Cannot: Do anything, create, edit
     │         Dashboard: Audit (compliance focus)
     │
     └─ Default: VIEWER
         Show: Limited read-only access
         Can: View only
         Dashboard: Minimal
*/

// ============= PRICING MODEL =============

/*
                Monthly    Annual      Good For
────────────────────────────────────────────────
STARTER         $99        $1,188     Startups
├─ 5 users                             5-50 people
├─ ACH only                            <$1M/month
└─ Basic features

PROFESSIONAL    $299       $3,588     Mid-market
├─ 20 users                            50-500 people
├─ ACH+Wire+RTP                        $1M-$10M/month
├─ Advanced features
└─ Limited API

ENTERPRISE      Custom    Variable    Enterprises
├─ Unlimited                           500+ people
├─ All payment types                   $10M+/month
├─ Full features
├─ Full API
├─ Dedicated support
└─ Usually $5k-50k+/month

EXAMPLE REVENUE:
──────────────

100 Starter customers:
├─ 100 × $99 = $9,900/month
└─ Annual: $118,800

100 Professional customers:
├─ 100 × $299 = $29,900/month
└─ Annual: $358,800

10 Enterprise customers (avg $10k):
├─ 10 × $10,000 = $100,000/month
└─ Annual: $1,200,000

Total Annual Revenue: ~$1.7M
Cost of Goods Sold: ~$200k (bank integrations, compliance)
Gross Margin: ~88%
→ Highly profitable at scale
*/

// ============= QUICK REFERENCE: User Capabilities =============

/*
QUICK LOOKUP TABLE:

What can I do?
──────────────

Role                | Create | Approve | View | Configure | Support
────────────────────┼────────┼─────────┼──────┼───────────┼─────────
TENANT_ADMIN        | ✓      | ✓       | ✓    | ✓         | All
FINANCE_MANAGER     | ✓      | ❌      | ✓    | ❌        | Own
DIRECTOR            | ❌     | ✓       | ✓    | ❌        | Own
ACCOUNTANT          | ❌     | ❌      | ✓    | ❌        | Own
AUDITOR             | ❌     | ❌      | ✓    | ❌        | All (audit)
API_USER            | ✓*     | ❌      | ✓    | ❌        | API only
VENDOR_MANAGER      | ❌     | ❌      | ✓    | ❌        | Vendors
VIEWER              | ❌     | ❌      | ✓    | ❌        | Limited

* = Via API only

What dashboard do I see?
────────────────────────

ADMIN:    [KPIs] [Payments] [Approvals] [Teams] [Reports] [Settings]
MANAGER:  [KPIs] [Create→] [Payments] [Vendors] [Reports]
DIRECTOR: [KPIs] [Approval Queue→] [Payments] [Reports]
ACCOUNTANT: [KPIs] [Payments (read)] [Reports]
AUDITOR:  [Audit Trail] [Compliance] [Reports (export)]
API_USER: [API Keys] [Webhooks] [Transactions]
VIEWER:   [Payments (read)] [Reports]
*/

// ============= THE BIG PICTURE =============

/*
WHY THIS MATTERS:
────────────────

Traditional (Fiserv-like):
├─ Deploy separately for each customer
├─ Maintain separate databases
├─ Separate code bases for customization
├─ Each company pays for full infrastructure
└─ EXPENSIVE ($5k-50k+/month minimum)

PaymentFlow (Multi-Tenant):
├─ One code base for all customers
├─ One database (with tenant isolation)
├─ Same API, same infrastructure
├─ Features unlocked by tier
├─ Starts at $99/month for startups
└─ Scales to $50k+/month for enterprises

Result:
├─ Startups can afford to use it ($99/month)
├─ Mid-market gets professional solution ($299/month)
├─ Enterprises get full custom platform (negotiated)
└─ Everyone uses the same reliable platform

COMPETITIVE ADVANTAGE:
──────────────────────

✓ Better pricing for small companies
✓ Faster onboarding (instant setup)
✓ More reliable (battle-tested by all customers)
✓ Better features (funded by aggregate revenue)
✓ Professional approvals infrastructure
✓ Compliance built-in
✓ Beautiful UI (modern design)
✓ Mobile-friendly
✓ API-first
✓ Webhook support
✓ Real-time updates
✓ Cost-effective (no per-payment fees for most tiers)
*/

export default {};
