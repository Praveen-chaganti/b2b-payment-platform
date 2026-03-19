"""
B2B Payment Platform - User Personas & Role-Based UI
Different users see different screens based on their role and tenant
"""

# ============= User Personas with Real Workflows =============

PERSONA_1_STARTUP_CEO = {
    "name": "Sarah Chen",
    "company": "TechStartup Inc",
    "company_size": "10 employees",
    "role": "TENANT_ADMIN",
    "title": "CEO & Founder",
    "approval_limit": "Unlimited",
    
    "responsibilities": [
        "Strategic business decisions",
        "Approve large payments (>$25k)",
        "Set company payment policies",
        "Manage user access"
    ],
    
    "daily_workflow": """
    Morning:
    1. Check Dashboard - see daily volume, pending approvals
    2. Review Approval Queue - 2-3 payments awaiting approval
    3. Approve/Reject with notes
    4. Check Compliance Score - ensure AML passed
    
    Weekly:
    1. Run Analytics Report
    2. Review vendor list
    3. Adjust approval thresholds if needed
    
    Monthly:
    1. Executive summary report
    2. Reconciliation verification
    3. Update settings/integrations
    """,
    
    "screens_accessed": [
        "Dashboard (full)",
        "Approval Queue (all)",
        "Payment Details",
        "Create Payment (if needed)",
        "Analytics & Reports",
        "Settings & Configuration",
        "User Management",
        "Billing & Subscription"
    ],
    
    "permissions": [
        "Create all payment types",
        "View all payments",
        "Approve any amount",
        "Override approvals",
        "Manage users",
        "Configure system settings"
    ]
}

PERSONA_2_MIDSIZE_AP_MANAGER = {
    "name": "Jennifer Rodriguez",
    "company": "Manufacturing Corp",
    "company_size": "100 employees",
    "role": "FINANCE_MANAGER",
    "title": "AP Manager",
    "approval_limit": "$10,000",
    
    "responsibilities": [
        "Create and manage payments",
        "Bulk payment uploads",
        "Vendor management",
        "Team oversight (3 coordinators)",
        "Payment reconciliation"
    ],
    
    "daily_workflow": """
    Morning:
    1. Check inbox for vendor invoices
    2. Dashboard - see pending payments waiting approval
    3. Create 5-10 ACH payments from invoices
    4. Assign to team members if needed
    5. Monitor approval status
    
    Mid-Day:
    1. Bulk upload 20+ invoice payments via CSV
    2. Scan for errors/duplicates
    3. Submit batch for approval
    
    Afternoon:
    1. Follow up on payments awaiting approval
    2. Update vendor information
    3. Reconcile matched payments with accounting
    
    Weekly:
    1. Team meeting with 3 coordinators
    2. Review approval metrics
    3. Export weekly payment summary
    """,
    
    "screens_accessed": [
        "Dashboard (limited - team only)",
        "Create Payment Form",
        "Bulk Payment Upload",
        "Payment Status Tracking",
        "Vendor Management",
        "Team Management",
        "Reports (payments only)"
    ],
    
    "permissions": [
        "Create ACH/Wire payments",
        "Bulk upload payments",
        "View team's payments",
        "Manage vendors",
        "Export reports",
        "Cannot: Approve payments, change settings"
    ]
}

PERSONA_3_ENTERPRISE_APPROVER = {
    "name": "Robert Martinez",
    "company": "Global Bank Corp",
    "company_size": "1000+ employees",
    "role": "DIRECTOR",
    "title": "Director of Payments",
    "approval_limit": "$500,000",
    
    "responsibilities": [
        "Approve payments $10k-$500k",
        "Fraud detection/risk management",
        "Compliance oversight",
        "Approver team management",
        "SLA monitoring"
    ],
    
    "daily_workflow": """
    Morning:
    1. Dashboard - see metric dashboard
    2. Approval Queue - typically 30-50 pending approvals
    3. Sort by urgency/amount
    4. Review risk flags:
       - High-risk vendor? → Deeper check
       - Unusual amount? → Verify invoice
       - New recipient? → Compliance check
    5. Approve 20-30 payments
    
    Mid-Day:
    1. Escalate high-risk payments to CFO
    2. Reject fraudulent/suspicious payments
    3. Add notes to rejections
    4. Team coaching - explain decisions
    
    Afternoon:
    1. Analytics review - approval metrics
    2. Trend analysis
    3. Compliance reporting
    
    Weekly:
    1. Risk management meeting
    2. Approve policies
    3. Performance review with team
    """,
    
    "screens_accessed": [
        "Executive Dashboard",
        "Approval Queue (filtered by approval limit)",
        "Payment Details (with risk scoring)",
        "Compliance Summary",
        "Team Analytics",
        "Risk Reports"
    ],
    
    "permissions": [
        "View all payments",
        "Approve up to $500k",
        "Reject with notes",
        "Escalate to higher level",
        "View compliance data",
        "View team reports"
    ]
}

PERSONA_4_STARTUP_COORDINATOR = {
    "name": "Tom Johnson",
    "company": "TechStartup Inc",
    "company_size": "10 employees",
    "role": "FINANCE_MANAGER",
    "title": "Finance Coordinator",
    "approval_limit": "$0 (needs approval)",
    
    "responsibilities": [
        "Create simple ACH payments",
        "Match invoices to POs",
        "Basic data entry",
        "Payment status tracking"
    ],
    
    "daily_workflow": """
    Morning:
    1. Log in - simplified dashboard
    2. See only 'Create Payment' button prominently
    3. Grab stack of invoices
    4. For each invoice:
       - Click "New Payment"
       - Select vendor from dropdown
       - Enter amount from invoice
       - Select due date
       - Click Submit
    5. System shows: "Submitted for approval"
    
    Afternoon:
    1. Check status of payments created yesterday
    2. Print confirmation for records
    3. File invoices
    """,
    
    "screens_accessed": [
        "Simplified Dashboard (pending approvals only)",
        "Create Payment Form (step-by-step)",
        "Payment Status (view only)",
        "Vendor Lookup"
    ],
    
    "permissions": [
        "Create ACH payments only",
        "View own payments",
        "Cannot: Approve, view others, settings"
    ]
}

PERSONA_5_ENTERPRISE_AUDITOR = {
    "name": "James Wilson",
    "company": "Global Bank Corp",
    "company_size": "1000+ employees",
    "role": "AUDITOR",
    "title": "Internal Audit Manager",
    "approval_limit": "Read-only",
    
    "responsibilities": [
        "Quarterly compliance audits",
        "Verify payment authorization",
        "Check for fraud/anomalies",
        "Regulatory reporting",
        "Policy compliance verification"
    ],
    
    "daily_workflow": """
    Monthly/Quarterly Audit Cycle:
    
    Planning (Week 1):
    1. Login to audit dashboard
    2. Define sample size for testing
    3. Set date ranges
    4. Export payment universe
    
    Testing (Weeks 2-4):
    1. Review approval workflows
    2. Verify manager approvals correct
    3. Trace payments to settlements
    4. Check vendor authorization
    5. Verify compliance checks (AML/KYC)
    
    Reporting (Week 4):
    1. Generate audit reports
    2. Export transaction details
    3. Identify control weaknesses
    4. Present findings to management
    """,
    
    "screens_accessed": [
        "Audit Dashboard",
        "Payment Audit Trail (full history)",
        "Approval Workflow Verification",
        "Compliance Check Results",
        "Settlement Reconciliation",
        "User Activity Logs",
        "Report Generator (export only)"
    ],
    
    "permissions": [
        "View all payments (read-only)",
        "View compliance data",
        "Export audit reports",
        "View user activity logs",
        "Cannot: Create, approve, modify anything"
    ]
}

PERSONA_6_ENTERPRISE_FINTECH = {
    "name": "Dev Team",
    "company": "PaymentFlow Inc",
    "company_size": "50 employees",
    "role": "API_USER",
    "title": "API Integration",
    "approval_limit": "N/A (programmatic)",
    
    "responsibilities": [
        "Integrate payment API into customer platform",
        "Handle 10,000+ payments/day via API",
        "Monitor error rates",
        "Webhook management"
    ],
    
    "daily_workflow": """
    Development:
    1. Use API documentation
    2. Create test payments in sandbox
    3. Verify approval workflows
    4. Set up webhook handlers
    
    Production Operations:
    1. Monitor API health metrics
    2. Track payment volume
    3. Handle failed payments
    4. Customer support escalations
    
    Integration:
    1. Create payments for customers via API
    2. Track status with webhooks
    3. Handle errors gracefully
    """,
    
    "screens_accessed": [
        "API Dashboard",
        "API Keys Management",
        "Webhook Logs",
        "Transaction History (via API)",
        "Error/Failure Analysis"
    ],
    
    "permissions": [
        "Create payments (via API only)",
        "View payment status",
        "Access webhooks",
        "Cannot: Access UI, approve, manage settings"
    ]
}


# ============= Dashboard Variations by Role =============

DASHBOARD_LAYOUTS = {
    "TENANT_ADMIN": {
        "layout": "Executive Dashboard",
        "sections": [
            {
                "name": "KPI Cards",
                "items": [
                    "Total Volume (month)",
                    "Pending Approvals",
                    "Compliance Score",
                    "Failed Payments",
                    "User Activity"
                ]
            },
            {
                "name": "Recent Payments",
                "features": [
                    "Full table with all columns",
                    "Filters: status, type, amount, date",
                    "Sort: any column",
                    "Actions: View, Edit, Cancel, View Audit"
                ]
            },
            {
                "name": "Approval Queue",
                "features": [
                    "All pending approvals",
                    "Risk indicators",
                    "Quick approve/reject"
                ]
            },
            {
                "name": "Analytics & Reports",
                "charts": [
                    "Payment volume trend",
                    "Approval cycle time",
                    "Payment type breakdown",
                    "Vendor analysis",
                    "Compliance metrics"
                ]
            },
            {
                "name": "Team Management",
                "features": [
                    "User list",
                    "Role assignments",
                    "Activity monitoring"
                ]
            }
        ]
    },
    
    "FINANCE_MANAGER": {
        "layout": "Operational Dashboard",
        "sections": [
            {
                "name": "Quick Stats",
                "items": [
                    "Payments Created (today)",
                    "Payments Awaiting Approval",
                    "Settled Payments (week)"
                ]
            },
            {
                "name": "[+ NEW PAYMENT] Button (PROMINENT)",
                "features": [
                    "Large, centered button",
                    "Quick access to create form"
                ]
            },
            {
                "name": "My Payments",
                "features": [
                    "Payments created by this user",
                    "Status tracking",
                    "Filter: pending, approved, settled"
                ]
            },
            {
                "name": "Vendor List",
                "features": [
                    "Quick vendor lookup",
                    "Add/Edit vendors",
                    "Recent vendors"
                ]
            },
            {
                "name": "Team Metrics",
                "features": [
                    "Team member activity",
                    "Payment assignment"
                ]
            }
        ]
    },
    
    "APPROVER": {
        "layout": "Approval-Focused Dashboard",
        "sections": [
            {
                "name": "Approval Queue (MAIN FOCUS)",
                "features": [
                    "Pending approvals filtered by amount limit",
                    "Color-coded by risk",
                    "Sorted by urgency/overdue"
                ]
            },
            {
                "name": "Quick Stats",
                "items": [
                    "Awaiting Your Approval",
                    "Approved Today",
                    "Rejected Today"
                ]
            },
            {
                "name": "Payment View",
                "features": [
                    "Read-only payment list",
                    "Status tracking"
                ]
            },
            {
                "name": "No Create/Settings",
                "features": [
                    "Hidden: Create Payment button",
                    "Hidden: Settings"
                ]
            }
        ]
    },
    
    "ACCOUNTANT": {
        "layout": "Reporting Dashboard",
        "sections": [
            {
                "name": "Payment Overview",
                "items": [
                    "Total Payments (month)",
                    "Total Amount (month)",
                    "Average Payment Size",
                    "Settlement Status"
                ]
            },
            {
                "name": "Payments List (Read-only)",
                "features": [
                    "View only (no edit/cancel)",
                    "Sort/Filter basic fields",
                    "No vendor management"
                ]
            },
            {
                "name": "Reports & Export",
                "features": [
                    "Monthly summary report",
                    "Vendor reconciliation",
                    "Export to Excel/CSV"
                ]
            },
            {
                "name": "Hidden Sections",
                "features": [
                    "Create Payment",
                    "Approvals",
                    "Compliance Details",
                    "Settings"
                ]
            }
        ]
    },
    
    "AUDITOR": {
        "layout": "Audit Dashboard",
        "sections": [
            {
                "name": "Audit Trail Search",
                "features": [
                    "Search by date range",
                    "Search by user",
                    "Search by amount",
                    "Search by approval status"
                ]
            },
            {
                "name": "Payment Verification",
                "features": [
                    "View full payment details",
                    "View approval chain (who approved)",
                    "View compliance checks passed",
                    "View settlement confirmation",
                    "View audit log"
                ]
            },
            {
                "name": "Compliance Verification",
                "features": [
                    "AML results",
                    "KYC status",
                    "Sanctions screening",
                    "Risk scores"
                ]
            },
            {
                "name": "Export & Reporting",
                "features": [
                    "Export audit samples",
                    "Generate audit reports",
                    "Transaction export"
                ]
            },
            {
                "name": "No Operational Access",
                "features": [
                    "Cannot: Create, Approve, Edit anything"
                ]
            }
        ]
    },
    
    "API_USER": {
        "layout": "Technical Dashboard",
        "sections": [
            {
                "name": "API Keys",
                "features": [
                    "View/Rotate API keys",
                    "View usage metrics",
                    "Rate limit status"
                ]
            },
            {
                "name": "Recent Transactions",
                "features": [
                    "Via API only",
                    "Search by transaction ID",
                    "View error logs"
                ]
            },
            {
                "name": "Webhooks",
                "features": [
                    "Manage webhook endpoints",
                    "View webhook logs",
                    "Retry failed webhooks"
                ]
            },
            {
                "name": "Integration Status",
                "features": [
                    "API health",
                    "Uptime status",
                    "Error rates"
                ]
            },
            {
                "name": "No UI For",
                "features": [
                    "Cannot: Use payment UI, approve, view other users"
                ]
            }
        ]
    }
}


# ============= Form & Button Visibility by Role =============

FORM_ELEMENT_VISIBILITY = {
    # Create Payment Form
    "CREATE_PAYMENT_FORM": {
        "TENANT_ADMIN": {
            "payer_account": "visible",
            "payee_name": "visible",
            "payee_account": "visible",
            "amount": "visible",
            "payment_type": "visible + can_select_all",
            "invoice_numbers": "visible",
            "bulk_upload": "visible",
            "submit": "visible"
        },
        "FINANCE_MANAGER": {
            "payer_account": "pre_selected",
            "payee_name": "visible",
            "payee_account": "visible",
            "amount": "visible",
            "payment_type": "visible (ACH/Wire only)",
            "invoice_numbers": "visible",
            "bulk_upload": "visible",
            "submit": "visible"
        },
        "COORDINATOR": {
            "payer_account": "pre_selected + disabled",
            "payee_name": "visible + vendor_dropdown",
            "payee_account": "auto_filled_from_vendor",
            "amount": "visible",
            "payment_type": "pre_selected (ACH) + disabled",
            "invoice_numbers": "visible",
            "bulk_upload": "hidden",
            "submit": "visible"
        },
        "APPROVER": {
            "entire_form": "hidden"
        },
        "ACCOUNTANT": {
            "entire_form": "hidden"
        }
    },
    
    # Approval Form
    "APPROVAL_FORM": {
        "TENANT_ADMIN": {
            "approve_button": "visible",
            "reject_button": "visible",
            "override_button": "visible",
            "escalate_button": "visible",
            "notes": "optional"
        },
        "DIRECTOR": {
            "approve_button": "visible (if in approval limit)",
            "reject_button": "visible (if in approval limit)",
            "override_button": "hidden",
            "escalate_button": "visible (escalate to CFO)",
            "notes": "optional"
        },
        "APPROVER": {
            "approve_button": "visible (if in approval limit)",
            "reject_button": "visible (if in approval limit)",
            "override_button": "hidden",
            "escalate_button": "visible (escalate to director)",
            "notes": "required_for_rejection"
        },
        "FINANCE_MANAGER": {
            "entire_form": "hidden"
        },
        "AUDITOR": {
            "entire_form": "hidden"
        }
    }
}


# ============= Navigation Menu by Role =============

NAVIGATION_MENUS = {
    "TENANT_ADMIN": [
        {"label": "Dashboard", "icon": "home", "url": "/dashboard"},
        {"label": "Payments", "icon": "send", "submenus": [
            {"label": "Create Payment", "url": "/payments/create"},
            {"label": "Payment List", "url": "/payments"},
            {"label": "Bulk Upload", "url": "/payments/bulk"}
        ]},
        {"label": "Approvals", "icon": "check", "url": "/approvals"},
        {"label": "Vendors", "icon": "users", "url": "/vendors"},
        {"label": "Reports", "icon": "bar-chart", "url": "/reports"},
        {"label": "Compliance", "icon": "shield", "url": "/compliance"},
        {"label": "Team", "icon": "people", "url": "/team"},
        {"label": "Settings", "icon": "gear", "url": "/settings"},
        {"label": "Billing", "icon": "credit-card", "url": "/billing"}
    ],
    
    "FINANCE_MANAGER": [
        {"label": "Dashboard", "icon": "home", "url": "/dashboard"},
        {"label": "Create Payment", "icon": "plus", "url": "/payments/create", "highlight": True},
        {"label": "My Payments", "icon": "send", "url": "/payments"},
        {"label": "Bulk Upload", "icon": "upload", "url": "/payments/bulk"},
        {"label": "Vendors", "icon": "users", "url": "/vendors"},
        {"label": "Reports", "icon": "bar-chart", "url": "/reports"}
    ],
    
    "APPROVER": [
        {"label": "Dashboard", "icon": "home", "url": "/dashboard"},
        {"label": "Approval Queue", "icon": "check", "url": "/approvals", "badge": "5 pending"},
        {"label": "Payments", "icon": "send", "url": "/payments", "read_only": True},
        {"label": "Reports", "icon": "bar-chart", "url": "/reports"}
    ],
    
    "ACCOUNTANT": [
        {"label": "Dashboard", "icon": "home", "url": "/dashboard"},
        {"label": "Payments", "icon": "send", "url": "/payments", "read_only": True},
        {"label": "Reports", "icon": "bar-chart", "url": "/reports"}
    ],
    
    "AUDITOR": [
        {"label": "Audit Dashboard", "icon": "home", "url": "/audit"},
        {"label": "Audit Trail", "icon": "history", "url": "/audit/trail"},
        {"label": "Compliance Verification", "icon": "check", "url": "/audit/compliance"},
        {"label": "Reports", "icon": "download", "url": "/audit/reports"}
    ],
    
    "API_USER": [
        {"label": "API Keys", "icon": "key", "url": "/api/keys"},
        {"label": "Recent Transactions", "icon": "history", "url": "/api/transactions"},
        {"label": "Webhooks", "icon": "webhook", "url": "/api/webhooks"},
        {"label": "Documentation", "icon": "book", "url": "/docs/api"}
    ]
}


# ============= Sample Screen: Different Role Views =============

"""
SCENARIO: Same Payment - Different Views by Role

Payment: TXN-202402280001
Vendor: Supplier ABC Corp
Amount: $25,000

─────────────────────────────────────────────────────────

TENANT_ADMIN View:
┌─────────────────────────────────────────┐
│ Payment Details                   [Menu]│
├─────────────────────────────────────────┤
│ ID: TXN-202402280001                    │
│ Vendor: Supplier ABC Corp               │
│ Amount: $25,000                         │
│ Type: ACH                               │
│ Status: ✓ APPROVED by John Doe 10:35 AM│
│ Risk: 15/100 (Low) ✓                    │
│ Compliance: All Passed ✓                │
│                                         │
│ [Edit] [Cancel] [View Audit] [...]      │
│                                         │
│ APPROVAL CHAIN:                         │
│ 1. Submitted by John (10:30 AM)        │
│ 2. Approved by Sarah (10:35 AM)        │
│    "Invoice matched. Verified amount" │
│                                         │
│ SETTLEMENT:                             │
│ • Network: ACH                          │
│ • Expected: 2/29/2024                  │
│ • Status: Pending                       │
└─────────────────────────────────────────┘

─────────────────────────────────────────────────────────

FINANCE_MANAGER View (Created it):
┌─────────────────────────────────────────┐
│ Payment Status                          │
├─────────────────────────────────────────┤
│ ID: TXN-202402280001                    │
│ To: Supplier ABC Corp ($25,000)         │
│ Status: ✓ APPROVED                      │
│                                         │
│ Timeline:                               │
│ • Submitted: 10:30 AM ✓                 │
│ • Approved: 10:35 AM ✓                  │
│ • Est. Settlement: 2/29/2024            │
│                                         │
│ [View Full Details] [Duplicate Payment]│
└─────────────────────────────────────────┘
(Less detail, only info they need to know)

─────────────────────────────────────────────────────────

APPROVER View (May need to approve):
┌─────────────────────────────────────────┐
│ Approval Review                         │
├─────────────────────────────────────────┤
│ Supplier ABC Corp | $25,000             │
│ TXN-202402280001 | Submitted by John    │
│                                         │
│ COMPLIANCE CHECK:                       │
│ ✓ KYC: Verified                         │
│ ✓ AML: Passed (risk: 15/100)            │
│ ✓ Sanctions: Cleared                    │
│                                         │
│ DECISION: [✓ Approve] [✗ Reject]       │
│ Notes: ________________                 │
│                                         │
│ Note: Once approved, no edit possible  │
└─────────────────────────────────────────┘
(Focus on approval decision only)

─────────────────────────────────────────────────────────

ACCOUNTANT View (Read-only):
┌─────────────────────────────────────────┐
│ Payment                                 │
├─────────────────────────────────────────┤
│ Supplier ABC Corp                       │
│ Amount: $25,000                         │
│ Status: Approved ✓                      │
│ Date: 2/28/2024                        │
│ Settled: No                             │
│                                         │
│ (Limited detail for reconciliation)    │
│                                         │
│ [Print] [Export to Excel]              │
└─────────────────────────────────────────┘
(Minimal details, export focus)

─────────────────────────────────────────────────────────

AUDITOR View (Full compliance detail):
┌─────────────────────────────────────────┐
│ Audit: Payment TXN-202402280001         │
├─────────────────────────────────────────┤
│ Payment: $25,000 to Supplier ABC Corp   │
│ Date: 2/28/2024 @ 10:30 AM            │
│ Created By: John Doe (Finance Manager) │
│ Approved By: Sarah Chen (CEO)          │
│ Approval Time: 5 minutes                │
│                                         │
│ COMPLIANCE TRAIL:                       │
│ ✓ KYC Check: 2024-01-15 (verified)     │
│ ✓ AML: Passed (risk: 15, threshold: 50)│
│ ✓ Sanctions: OFAC, EU - Cleared        │
│ ✓ Vendor Auth: Confirmed in system     │
│                                         │
│ AUTHORIZATION:                          │
│ ✓ Sarah's approval limit: Unlimited    │
│ ✓ John's creation limit: $10k (OK)     │
│ ✓ Vendor in whitelist: Yes             │
│                                         │
│ SETTLEMENT:                             │
│ Network: ACH | Reference: ACH-123456   │
│ Expected: 2/29/2024 | Status: Pending  │
│                                         │
│ [Export Audit] [Verify] [Print]        │
│                                         │
│ No issues found. Payment compliant.    │
└─────────────────────────────────────────┘
(Full compliance verification)
"""

print("✓ Multi-tenant user personas and role-based UI variations loaded")
