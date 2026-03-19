# B2B Payment Platform - Complete UI/UX Design Guide

## Table of Contents
1. Design System & Aesthetics
2. User Flows
3. Screen Designs & Wireframes
4. Component Library
5. Mobile Responsiveness
6. Accessibility Guidelines

---

## Part 1: Design System & Aesthetics

### 1.1 Design Philosophy

**Target Audience**: Finance teams, treasurers, CFOs, payment processors
**Tone**: Professional, trustworthy, modern, efficient
**Aesthetic**: Clean minimalism with data-driven focus

### 1.2 Color Palette

```
Primary Brand: #1E3A8A (Deep Blue) - Trust, stability, banking
Accent Color: #06B6D4 (Cyan) - Action, energy, modern
Success: #10B981 (Green) - Approved, confirmed, success
Warning: #F59E0B (Amber) - Attention needed, pending
Danger: #EF4444 (Red) - Failed, blocked, critical
Neutral: #64748B (Slate) - Secondary text, disabled states
Light Background: #F8FAFC (Slate-50) - Page background
White: #FFFFFF - Cards, panels
Dark: #0F172A (Slate-900) - Primary text

Gradients:
- Trust Gradient: #1E3A8A → #0F172A (left to right)
- Success Gradient: #10B981 → #059669 (subtle)
- Alert Gradient: #F59E0B → #D97706 (warning zone)
```

### 1.3 Typography

**Display Font**: `Outfit` (Google Fonts)
- Used for: Page headers, large numbers, important metrics
- Weight: Bold (700), SemiBold (600)
- Style: Modern, geometric, professional

**Body Font**: `Inter` (Google Fonts)
- Used for: Body text, labels, descriptions
- Weights: Regular (400), SemiBold (600), Bold (700)
- Style: Highly legible, excellent readability

**Monospace Font**: `JetBrains Mono` or `Courier Prime`
- Used for: Transaction IDs, account numbers, codes
- Purpose: Clear distinction for technical data

### 1.4 Spacing System

```
Base Unit: 4px

Spacing Scale:
xs: 4px   (tight)
sm: 8px   (compact)
md: 16px  (standard)
lg: 24px  (spacious)
xl: 32px  (generous)
2xl: 48px (very generous)
3xl: 64px (maximum)

Card Padding: 24px (lg)
Page Padding: 32px (xl)
Component Gap: 16px (md)
```

### 1.5 Border Radius

```
- Subtle: 4px (small inputs, badges)
- Standard: 8px (cards, buttons)
- Large: 12px (modals, panels)
- Round: 50% (avatars, dots)
```

### 1.6 Shadows & Elevation

```
Subtle (hover): 0 1px 3px rgba(0,0,0,0.1)
Standard (card): 0 1px 3px rgba(0,0,0,0.1), 0 1px 2px rgba(0,0,0,0.06)
Elevated (modal): 0 20px 25px rgba(0,0,0,0.1), 0 10px 10px rgba(0,0,0,0.04)
Deep (menu): 0 25px 50px rgba(0,0,0,0.15)
```

---

## Part 2: Key Screens & User Flows

### 2.1 Dashboard Flow

```
Entry Point: /dashboard

Screen Hierarchy:
1. KPI Cards (top) - Real-time metrics
   - Total Processed (month)
   - Pending Approval
   - Compliance Score
   - Failed Payments

2. Active Payments Table (middle)
   - Sortable/filterable
   - Status indicators
   - Quick actions

3. Compliance Overview (bottom)
   - AML Status
   - KYC Verification
   - Network Compliance

Actions Available:
- Create New Payment (+)
- Filter by status/type
- View payment details
- Access approval queue
```

### 2.2 Payment Creation Flow

```
Multi-Step Wizard: /payments/create

Step 1: Amount & Account Selection
├─ From Account (select)
├─ Amount (input + validation)
├─ Currency (select)
└─ AI Recommendation (auto-suggest payment type)

Step 2: Recipient Details
├─ Payee Name (text input, searchable)
├─ Account Number (masked input)
├─ Routing Number (formatted input)
├─ Country (select)
└─ Compliance validation

Step 3: Payment Details
├─ Purpose (textarea, char counter)
├─ Invoice Numbers (tags)
├─ Due Date (date picker)
└─ Reference ID (auto-generated)

Step 4: Review & Confirm
├─ Summary of all fields
├─ Compliance check results
├─ Estimated timeline
└─ Submit button with confirmation

User Journey:
1. Click "New Payment" button
2. Enter amount (agent suggests best route)
3. Search & select payee
4. Add invoice details
5. Review all information
6. Confirm submission
→ Payment enters approval workflow
```

### 2.3 Approval Queue Flow

```
Entry Point: /approvals

Screen Layout:
Left Side (70%):
  - Filter/Sort controls
  - List of pending approvals
  - Cards show:
    * Vendor name + Transaction ID
    * Amount (large)
    * Risk score with color
    * Current approval level
    * Time submitted
    * Flags (if any)

Right Side (30%):
  - Selected approval details
  - Compliance check status
  - Decision notes textarea
  - Approve/Reject buttons

Approval Rules:
├─ <$10k: Auto-approve if low risk
├─ $10k-$50k: Manager approval required
├─ $50k-$500k: Director approval required
└─ >$500k: VP approval required (multi-sign)

Status Progression:
pending → manager_review → director_review → approved → processing → settled
```

### 2.4 Real-Time Status Tracking

```
Entry Point: /payments/{transaction_id}

Components:
1. Header Section
   - Large transaction ID (monospace)
   - Amount (prominent)
   - Status badge (color-coded)

2. Timeline (vertical)
   - submitted → ✓
   - validated → ✓
   - compliance_check → ✓
   - awaiting_approval → 🕐 (current)
   - approved → ⏳
   - processing → ⏳
   - settled → ⏳

3. Details Panel
   - Payer info
   - Payee info
   - Amount breakdown
   - Fees & charges

4. Compliance Summary
   - ✓ KYC: Verified
   - ✓ AML: Passed
   - ✓ Sanctions: Cleared
   - ✓ Velocity: OK

5. Activity Log
   - All status changes
   - Who approved it
   - Timestamps
   - Notes

Real-time Updates:
- WebSocket connection for live updates
- Toast notifications on status change
- Sound/email alerts (configurable)
```

### 2.5 Reporting & Analytics

```
Entry Point: /reports

Available Reports:
├─ Daily Summary
│  ├─ Total payments processed
│  ├─ Amount by payment type
│  └─ Settlement status
├─ Compliance Report
│  ├─ AML flags & SARs filed
│  ├─ KYC verifications
│  └─ Risk scores distribution
├─ Vendor Analytics
│  ├─ Top vendors by amount
│  ├─ Payment frequency
│  └─ Average payment size
└─ Trend Analysis
   ├─ Month-over-month growth
   ├─ Approval cycle time
   └─ Failure rate trends

Visualizations:
- Line charts (payment volume over time)
- Bar charts (comparison data)
- Pie/Donut (payment type breakdown)
- Heatmaps (compliance risk)
- Tables (detailed records)

Export Options:
- PDF report
- Excel (.xlsx)
- CSV for accounting systems
```

---

## Part 3: Screen Designs & Components

### 3.1 Main Dashboard

```
┌─────────────────────────────────────────────────────────────┐
│ Payment Dashboard                    [+New Payment]         │
│ Manage and track B2B payments                               │
└─────────────────────────────────────────────────────────────┘

┌─────────────┬─────────────┬─────────────┬─────────────┐
│  Total      │  Pending    │  Compliance │  Failed     │
│  Processed  │  Approval   │  Score      │  Payments   │
│             │             │             │             │
│  $287.5K    │  $40.75K    │  98%        │  0          │
│  +12.5%     │  3 payments │  Excellent  │  No issues  │
└─────────────┴─────────────┴─────────────┴─────────────┘

┌─────────────────────────────────────────────────────────────┐
│ Recent Payments                             [Filter ⋮]      │
├─────────────────────────────────────────────────────────────┤
│ Vendor                Amount      Type    Status   Approval  │
├─────────────────────────────────────────────────────────────┤
│ Supplier ABC Corp     $25,000     ACH     ✓ Approved Approved│
│ Global Vendors Ltd    $50,000     Wire    ⬤ Processing Pending│
│ Tech Solutions Inc    $15,750     ACH     ⏳ Pending Manager │
│ European Partner GmbH $87,500     SWIFT   ✓ Settled  Done    │
└─────────────────────────────────────────────────────────────┘

┌──────────────────┬──────────────────┬──────────────────┐
│ AML Screening    │ KYC Verification │ Network Rules    │
│ ✓ Passed         │ ✓ Verified       │ ✓ Compliant      │
│ • OFAC cleared   │ • ID confirmed   │ • ACH format OK  │
│ • Sanctions OK   │ • Address valid  │ • Wire limits OK │
│ • Risk: 15/100   │ • Level: Std     │ • Velocity OK    │
└──────────────────┴──────────────────┴──────────────────┘
```

### 3.2 Payment Creation Form - Step 1

```
┌──────────────────────────────────────────────────┐
│  CREATE PAYMENT                                  │
├──────────────────────────────────────────────────┤
│                                                  │
│  Progress: ⬤ ─── ─── ───                        │
│            1     2    3    4                     │
│  Amount | Payee | Details | Review              │
│                                                  │
│  Payment Amount                                  │
│                                                  │
│  From Account *                                  │
│  ┌────────────────────────────────────────────┐ │
│  │ TechCorp Inc - Checking (***1234)        ▼ │ │
│  └────────────────────────────────────────────┘ │
│                                                  │
│  Amount *                    Currency *          │
│  ┌──────────────────┐  ┌──────────────┐        │
│  │$ 25,000.00      │  │ USD        ▼ │        │
│  └──────────────────┘  └──────────────┘        │
│                                                  │
│  💡 AI RECOMMENDATION                           │
│  ┌────────────────────────────────────────────┐ │
│  │ ⚡ ACH Transfer Recommended                │ │
│  │ Reason: Standard amount for domestic       │ │
│  │                                            │ │
│  │ Speed: 1-2 business days                  │ │
│  │ Fee: $25.00                               │ │
│  │ Status: Optimal ✓                         │ │
│  └────────────────────────────────────────────┘ │
│                                                  │
│  [← Back]                      [Next →]         │
└──────────────────────────────────────────────────┘
```

### 3.3 Approval Dashboard

```
┌──────────────────────────────────────────────────┐
│ Approval Queue                    [!] 2 Overdue  │
│ 3 pending approvals                              │
└──────────────────────────────────────────────────┘

┌────────────────────────────┬───────────────────┐
│                            │                   │
│ PENDING APPROVALS          │ REVIEW DETAILS    │
│                            │                   │
│ Filters: [All Levels ▼]    │ Selected approval │
│ Sort: [Most Urgent ▼]      │ details shown here│
│                            │                   │
│ ┌──────────────────────┐   │ Compliance: ✓    │
│ │ Supplier ABC Corp    │   │ AML: Passed      │
│ │ TXN-202402280001     │   │ KYC: Verified    │
│ │                      │   │                   │
│ │ $25,000              │   │ Decision Notes:  │
│ │ Manager approval     │   │ ┌───────────────┐ │
│ │ 30 min ago           │   │ │               │ │
│ │ Risk: 15/100 ✓       │   │ │ [textarea]    │ │
│ │ Status: ⏳ Pending   │   │ │               │ │
│ └──────────────────────┘   │ └───────────────┘ │
│                            │                   │
│ ┌──────────────────────┐   │ [✓ Approve]      │
│ │ Tech Solutions Inc   │   │ [✗ Reject]       │
│ │ TXN-202402280003     │   │ [Cancel]         │
│ │                      │   │                   │
│ │ $50,000              │   │ ⚠️ 5 days overdue│
│ │ Director approval    │   │                   │
│ │ 2h ago               │   │                   │
│ │ Risk: 32/100 ⚠️      │   │                   │
│ │ Status: ⏳ Pending   │   │                   │
│ └──────────────────────┘   │                   │
│                            │                   │
│ ┌──────────────────────┐   │                   │
│ │ Global Partners Ltd  │   │                   │
│ │ TXN-202402280004     │   │                   │
│ │                      │   │                   │
│ │ $150,000             │   │                   │
│ │ VP approval required │   │                   │
│ │ 4h ago               │   │                   │
│ │ Risk: 45/100 ⚠️      │   │                   │
│ │ Status: ⏳ Pending   │   │                   │
│ └──────────────────────┘   │                   │
│                            │                   │
└────────────────────────────┴───────────────────┘
```

### 3.4 Real-Time Status Page

```
┌─────────────────────────────────────────────────┐
│ Payment Status                    [Full Details] │
└─────────────────────────────────────────────────┘

TXN-202402280001

Amount: $25,000.00 USD        Status: ⏳ AWAITING APPROVAL
Recipient: Supplier ABC Corp   Risk Level: LOW (15/100)

TIMELINE
───────

submitted ──────────────────✓ 2024-02-28 10:30 AM
             ✓ Request received and queued

validated ───────────────── ✓ 2024-02-28 10:30:05 AM
             ✓ Format & fields validated

compliance_check ──────────✓ 2024-02-28 10:30:45 AM
             ✓ AML/KYC passed, Risk score: 15

fraud_analysis ────────────✓ 2024-02-28 10:31 AM
             ✓ No anomalies detected

awaiting_approval ─────────🕐 2024-02-28 10:31 AM (NOW)
             ⏳ Waiting for manager approval

approved ──────────────────⏳
approved_by_director ──────⏳
processing ────────────────⏳ Est. 1-2 days
settled ───────────────────⏳

DETAILS
──────

From: TechCorp Inc (Checking)
To: Supplier ABC Corp
    Account: ****7890
    Routing: 021000021

Amount: $25,000.00 USD
Fee: $25.00 (0.1%)
Total Debit: $25,025.00

COMPLIANCE SUMMARY
──────────────────

✓ KYC: Verified (2024-01-15)
✓ AML: Passed - Risk Score 15/100
✓ Sanctions: No matches (OFAC, EU lists)
✓ Velocity: Within daily limits
✓ Network Rules: ACH format compliant

ACTIVITY LOG
────────────

2024-02-28 10:31:15 - Payment submitted by john.doe@company.com
2024-02-28 10:30:45 - Compliance check passed
2024-02-28 10:30:05 - Format validation passed
2024-02-28 10:30:00 - Payment request received

Need help? [Contact Support]
```

---

## Part 4: Mobile Responsive Design

### 4.1 Mobile Dashboard (iPhone/Android)

```
[Mobile View - 375px width]

╔─────────────────────────╗
║ Payment Dashboard   ⚙️   ║
║ 3 pending approvals     ║
╚─────────────────────────╝

┌─────────────────────────┐
│ $287.5K                 │
│ Processed               │
│ +12.5%                  │
└─────────────────────────┘

┌─────────────────────────┐
│ $40.75K                 │
│ Pending                 │
│ 3 payments              │
└─────────────────────────┘

┌─────────────────────────┐
│ 98%                     │
│ Compliance              │
│ Excellent               │
└─────────────────────────┘

┌─────────────────────────┐
│ Recent Payments         │
├─────────────────────────┤
│ Supplier ABC            │
│ $25,000 · ACH           │
│ ✓ Approved              │
├─────────────────────────┤
│ Global Vendors          │
│ $50,000 · Wire          │
│ ⏳ Processing           │
├─────────────────────────┤
│ Tech Solutions          │
│ $15,750 · ACH           │
│ ⏳ Awaiting Manager     │
└─────────────────────────┘

[+ NEW PAYMENT] [APPROVALS]
```

### 4.2 Mobile Approval Queue

```
┌─────────────────────┐
│ Approval Queue  ≡   │
│ 3 pending           │
└─────────────────────┘

┌─────────────────────┐
│ Supplier ABC Corp   │
│ TXN-202402280001    │
│ $25,000 · ACH       │
│                     │
│ Manager approval    │
│ 30 min ago          │
│ Risk: 15 ✓          │
│ [View Details →]    │
└─────────────────────┘

┌─────────────────────┐
│ Tech Solutions Inc  │
│ TXN-202402280003    │
│ $50,000 · Wire      │
│                     │
│ Director approval   │
│ 2h ago              │
│ Risk: 32 ⚠️         │
│ [View Details →]    │
└─────────────────────┘
```

---

## Part 5: Component Library

### 5.1 Button Styles

```
Primary Button:
- Background: #1E3A8A
- Color: White
- Padding: 12px 24px
- Border-radius: 8px
- Font: Inter 600
- Hover: opacity 0.9
- Active: opacity 0.8

Secondary Button:
- Background: transparent
- Border: 2px #E5E7EB
- Color: #1E3A8A
- Hover: Background #F3F4F6

Success Button (Approve):
- Background: #10B981
- Color: White
- Hover: #059669

Danger Button (Reject):
- Background: #EF4444
- Color: White
- Hover: #DC2626
```

### 5.2 Status Badges

```
Approved:
- Background: #DCFCE7
- Border: #86EFAC
- Color: #15803D
- Icon: ✓

Pending:
- Background: #FEF3C7
- Border: #FDE68A
- Color: #92400E
- Icon: ⏳

Processing:
- Background: #CFFAFE
- Border: #A5F3FC
- Color: #0E7490
- Icon: ⬤ (animated)

Failed:
- Background: #FEE2E2
- Border: #FECACA
- Color: #991B1B
- Icon: ✗

Risk - Low:
- Background: #DCFCE7
- Color: #10B981

Risk - Medium:
- Background: #FEF3C7
- Color: #F59E0B

Risk - High:
- Background: #FEE2E2
- Color: #EF4444
```

### 5.3 Form Elements

```
Input Field:
- Border: 1px solid #D1D5DB
- Border-radius: 8px
- Padding: 10px 16px
- Font: Inter 400
- Focus: Ring 2px solid #06B6D4
- Error: Border #EF4444, Ring #FEE2E2

Select Dropdown:
- Styling same as input
- Arrow icon on right
- Hover: Border #9CA3AF

Textarea:
- Same as input
- Resize: vertical only
- Min-height: 100px

Checkbox:
- Size: 20px × 20px
- Border-radius: 4px
- Checked: Background #1E3A8A

Toggle Switch:
- Width: 44px, Height: 24px
- Background: #D1D5DB (off), #10B981 (on)
- Knob: 20px circle, animated
```

---

## Part 6: Animations & Interactions

### 6.1 Micro-interactions

```
Button Hover:
- Scale: 1.02
- Duration: 150ms
- Easing: ease-out
- Shadow: Increase

Card Hover:
- Shadow: Increase
- Duration: 200ms
- Transform: translateY(-2px)

Input Focus:
- Ring: 2px #06B6D4
- Duration: 100ms
- Glow: subtle

Status Change:
- Background flash: 200ms
- Slide in from side: 300ms
- Toast notification: slide up + fade

Payment Approved:
- Success animation: 500ms
- Checkmark animation: draw effect
- Confetti (subtle): 1000ms
- Redirect: 2000ms delay

Payment Rejected:
- Shake animation: 300ms
- Color transition: 200ms
- Modal slide down: 300ms
```

### 6.2 Page Transitions

```
Navigation:
- Fade-in: 200ms
- Slide from direction: 300ms

Modal Open:
- Overlay fade-in: 150ms
- Content slide down + fade: 200ms

Modal Close:
- Content slide up + fade: 200ms
- Overlay fade-out: 150ms
```

---

## Part 7: Accessibility Guidelines

### 7.1 Color Contrast

```
✓ WCAG AA compliance minimum
✓ Primary text (#0F172A) on light bg: 18.5:1
✓ Secondary text (#64748B) on light bg: 7.8:1
✓ Status colors:
  - Green (#10B981) on white: 4.5:1 ✓
  - Amber (#F59E0B) on white: 2.8:1 (add text color)
  - Red (#EF4444) on white: 3.7:1 ✓
```

### 7.2 Keyboard Navigation

```
✓ Tab order: Logical flow (left→right, top→bottom)
✓ Skip links: Main content, Navigation
✓ Focus indicators: Always visible, 2px ring
✓ Modals: Trap focus inside modal
✓ Escape key: Close modals/overlays
✓ Enter key: Confirm actions
```

### 7.3 Screen Reader Support

```
✓ Semantic HTML: <button>, <input>, <table>
✓ ARIA labels: form inputs, icons, status badges
✓ Alt text: all images
✓ Table headers: <th scope="col/row">
✓ Live regions: Status updates, notifications
✓ Form validation: aria-invalid, aria-describedby
```

---

## Part 8: Performance Optimization

### 8.1 Page Load Performance

```
Target Metrics:
- First Contentful Paint (FCP): < 1s
- Largest Contentful Paint (LCP): < 2.5s
- Cumulative Layout Shift (CLS): < 0.1
- Time to Interactive (TTI): < 3.5s

Optimization Strategies:
✓ Code splitting by route
✓ Image optimization (WebP, responsive)
✓ CSS minification & tree-shaking
✓ Lazy loading for below-fold components
✓ Service worker for offline support
✓ CDN for static assets
```

### 8.2 Runtime Performance

```
✓ React.memo for pure components
✓ useMemo for expensive calculations
✓ useCallback for event handlers
✓ Virtual scrolling for large lists
✓ Debounce/throttle for input events
✓ Pagination for large datasets
```

---

## Part 9: Implementation Stack

### Frontend Technologies

```
Framework: React 18+
  - TypeScript for type safety
  - Hooks for state management

State Management: Redux Toolkit
  - Slice pattern
  - Async thunks for API calls

Styling: Tailwind CSS + CSS Modules
  - Utility-first approach
  - Component-scoped styles

UI Library: Custom components + Headless UI
  - Radix UI for accessible primitives
  - Lucide React for icons

Real-time Updates: WebSocket
  - Socket.io or native WebSocket API
  - Redux middleware for updates

Charts: Recharts
  - Line, bar, pie charts
  - Responsive design built-in

Tables: TanStack Table (React Table)
  - Sorting, filtering, pagination
  - Server-side data handling

Forms: React Hook Form + Zod
  - Uncontrolled components
  - Type-safe validation

HTTP Client: Axios
  - Interceptors for auth tokens
  - Request/response transformation

Build Tool: Vite
  - Fast dev server
  - Optimized production build

Testing:
  - Jest for unit tests
  - React Testing Library for component tests
  - Cypress for E2E tests
```

---

## Part 10: File Structure

```
src/
├── components/
│   ├── Dashboard/
│   │   ├── Dashboard.tsx
│   │   ├── MetricCard.tsx
│   │   └── PaymentTable.tsx
│   ├── Payments/
│   │   ├── PaymentCreation/
│   │   │   ├── StepAmount.tsx
│   │   │   ├── StepPayee.tsx
│   │   │   ├── StepDetails.tsx
│   │   │   └── StepReview.tsx
│   │   ├── PaymentStatus.tsx
│   │   └── PaymentList.tsx
│   ├── Approvals/
│   │   ├── ApprovalQueue.tsx
│   │   ├── ApprovalCard.tsx
│   │   └── ApprovalDetails.tsx
│   ├── Common/
│   │   ├── Header.tsx
│   │   ├── Sidebar.tsx
│   │   ├── Button.tsx
│   │   └── Modal.tsx
│   └── Reports/
│       ├── ReportGenerator.tsx
│       └── Charts/
│
├── pages/
│   ├── Dashboard.tsx
│   ├── PaymentCreate.tsx
│   ├── ApprovalQueue.tsx
│   └── Reports.tsx
│
├── hooks/
│   ├── usePayments.ts
│   ├── useApprovals.ts
│   └── useAuth.ts
│
├── services/
│   ├── api.ts
│   ├── paymentService.ts
│   └── approvalService.ts
│
├── store/
│   ├── store.ts
│   ├── slices/
│   │   ├── paymentsSlice.ts
│   │   ├── approvalsSlice.ts
│   │   └── authSlice.ts
│   └── middleware/
│
├── styles/
│   ├── globals.css
│   ├── tailwind.config.js
│   └── colors.js
│
├── types/
│   ├── Payment.ts
│   ├── Approval.ts
│   └── Common.ts
│
└── App.tsx
```

---

## Part 11: Design Tokens (CSS Variables)

```css
:root {
  /* Colors */
  --color-primary: #1e3a8a;
  --color-secondary: #0f172a;
  --color-accent: #06b6d4;
  --color-success: #10b981;
  --color-warning: #f59e0b;
  --color-danger: #ef4444;
  
  /* Typography */
  --font-display: 'Outfit', sans-serif;
  --font-body: 'Inter', sans-serif;
  --font-mono: 'JetBrains Mono', monospace;
  
  /* Spacing */
  --spacing-xs: 4px;
  --spacing-sm: 8px;
  --spacing-md: 16px;
  --spacing-lg: 24px;
  --spacing-xl: 32px;
  
  /* Border Radius */
  --radius-sm: 4px;
  --radius-md: 8px;
  --radius-lg: 12px;
  
  /* Shadows */
  --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.05);
  --shadow-md: 0 4px 6px rgba(0, 0, 0, 0.1);
  --shadow-lg: 0 10px 15px rgba(0, 0, 0, 0.1);
  
  /* Z-Index */
  --z-dropdown: 10;
  --z-sticky: 20;
  --z-fixed: 30;
  --z-modal-backdrop: 40;
  --z-modal: 50;
  --z-tooltip: 60;
}
```

---

This comprehensive UI/UX guide ensures consistent, professional, and user-friendly design across the entire B2B Payment Platform.
