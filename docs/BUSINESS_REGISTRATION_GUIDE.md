# Business Registration & Onboarding Guide

## Complete Process for Companies to Register

---

## 📋 Overview

The B2B Payment Platform has a **12-step registration process** that guides companies through:
1. Initial signup
2. Plan selection
3. Email verification
4. Admin setup
5. Bank account connection
6. KYC/AML compliance
7. Team member setup
8. Vendor configuration
9. Approval workflow setup
10. API keys generation
11. Account activation
12. Ready to process payments

**Total Time: 24-48 hours** (mostly waiting for bank verification and compliance checks)

---

## 🎯 Registration Flow Diagram

```
START
  ↓
1️⃣  SIGNUP FORM
    [Company name, type, contact, volume]
    ↓
2️⃣  SELECT PLAN
    [Starter $99 | Professional $299 | Enterprise Custom]
    ↓
3️⃣  CREATE TENANT & ADMIN
    [Database records created]
    ↓
4️⃣  EMAIL VERIFICATION
    [Click link in email]
    ↓
5️⃣  LOGIN & SETUP
    [Change password, enable MFA]
    ↓
6️⃣  ADD BANK ACCOUNT
    [Account number, routing, bank name]
    ↓
7️⃣  VERIFY WITH MICRO DEPOSITS
    [Wait 2-3 days for $0.01 & $0.02 deposits]
    ↓
8️⃣  SUBMIT KYC INFO
    [Company legal name, tax ID, beneficial owners]
    ↓
9️⃣  COMPLIANCE CHECKS (1-2 days)
    [OFAC, Sanctions, AML screening]
    ├─ PASSED → Continue
    ├─ FLAGGED → Manual review
    └─ BLOCKED → Account frozen
    ↓
🔟 OPTIONAL: SETUP TEAM & VENDORS
    [Invite users, add suppliers]
    ↓
1️⃣1️⃣ ACTIVATE ACCOUNT
    [Confirm all steps complete]
    ↓
1️⃣2️⃣ READY! 🎉
    [Start processing payments]
```

---

## Step-by-Step Details

### Step 1: Signup Form

**What company provides:**
```
Company Information:
├─ Company name: "Acme Manufacturing Corp"
├─ Company type: "Manufacturing"
├─ Website: "https://acme.com"
├─ Employee count: 150
├─ Expected monthly volume: $5,000,000
├─ Industry: "Industrial Equipment"
│
Contact Information:
├─ Email: "john.smith@acme.com"
├─ Phone: "+1-555-0123"
├─ Address: "123 Main St, New York, NY 10001"
├─ City: "New York"
├─ State: "NY"
└─ Country: "USA"
```

**System creates:**
- Registration record (pending)
- Registration ID: `reg_xyz123`
- Status: `PENDING_PLAN_SELECTION`

---

### Step 2: Plan Selection

**Three Options:**

| Feature | STARTER | PROFESSIONAL | ENTERPRISE |
|---------|---------|--------------|------------|
| **Price** | $99/mo | $299/mo | Custom |
| **Employees** | 5-50 | 50-500 | 500+ |
| **Volume/Month** | <$1M | $1M-$10M | $10M+ |
| **Payment Types** | ACH + Wire | ACH + Wire + RTP | All + SWIFT |
| **Team Members** | 5 | 20 | Unlimited |
| **Approval Levels** | 1 | 3 | 5+ |
| **API** | ❌ | ✅ (100 req/min) | ✅ Unlimited |
| **Support** | Email | Phone | 24/7 Dedicated |

**After selection:**
- Tenant created in database
- Default settings applied
- Admin user created
- Status: `PENDING_EMAIL_VERIFICATION`

---

### Step 3: Email Verification

**Email Sent to Admin:**
```
Subject: Verify Your Email - PaymentFlow

Hi John,

Welcome to PaymentFlow! Please verify your email by clicking:

[VERIFY EMAIL BUTTON]
https://app.paymentflow.com/register/verify/abc123xyz789

This link expires in 24 hours.

Your temporary password: TempPass123!@

Best regards,
PaymentFlow Team
```

**After verification:**
- Email marked as verified
- Admin can log in
- Status: `EMAIL_VERIFIED`

---

### Step 4: Admin Login & Setup

**First Login Prompts:**

1. **Change Password**
   - Must be strong (12+ chars, mix of upper/lower/numbers/symbols)
   - Old password: TempPass123!@
   - New password: SecurePassword123!@

2. **Enable MFA**
   - TOTP (Google Authenticator)
   - SMS backup
   - Backup codes

3. **Set Company Preferences**
   - Logo upload
   - Brand colors
   - Default currency
   - Timezone

---

### Step 5: Add Bank Account

**Company enters:**
```
Account Name: "Operating Account"
Account Number: "123456789012"
Routing Number: "021000021"
Bank Name: "Bank of America"
Account Type: "Checking"
```

**System verifies:**
- ✓ Valid routing number format
- ✓ Bank exists in database
- ✓ Account number format valid

**Status: `PENDING_VERIFICATION`**

---

### Step 6: Micro-Deposit Verification

**What happens:**
1. System initiates two small deposits ($0.01 and $0.02)
2. Company waits 2-3 business days
3. Deposits appear in their bank account
4. Company logs in and enters the amounts

**In System:**
```
Enter Deposit Amounts:
Amount 1: 0.01
Amount 2: 0.02
[VERIFY BUTTON]
```

**Verification:**
- ✓ Amounts match
- Account marked as verified
- Status: `ACCOUNT_VERIFIED`
- Daily limits enabled

---

### Step 7: Submit KYC Information

**Company Legal Information:**
```json
{
  "company_legal_name": "Acme Manufacturing Corporation",
  "tax_id": "12-3456789",
  "annual_revenue": 50000000,
  "business_description": "Manufacturing industrial equipment",
  "beneficial_owners": [
    {
      "name": "John Smith",
      "title": "CEO",
      "percentage": 51,
      "ssn_last_4": "1234"
    },
    {
      "name": "Jane Doe",
      "title": "COO",
      "percentage": 49,
      "ssn_last_4": "5678"
    }
  ]
}
```

**Status: `KYC_SUBMITTED`**

---

### Step 8: Compliance Checks (Background)

**Automated Checks:**

1. **OFAC Screening**
   - Check company name against OFAC list
   - Check beneficial owner names
   - Result: ✅ PASSED (not on list)

2. **Sanctions Screening**
   - Check against Multiple Sanctions Lists
   - Verify country of operation
   - Result: ✅ PASSED (no flags)

3. **AML Verification**
   - Check for money laundering risk
   - Analyze transaction patterns
   - Result: ✅ PASSED (low risk)

4. **Company Legitimacy**
   - Verify with state business registry
   - Check company website
   - Verify phone/contact info
   - Result: ✅ PASSED (legitimate)

**Timeline: 1-2 business days**

**Possible Results:**
- ✅ **PASSED** → Proceed to activation
- ⚠️ **FLAGGED** → Manual review required
- ❌ **BLOCKED** → Account suspended

---

### Step 9: Optional - Setup Team Members

**Admin can invite users:**

```
Role: Finance Manager
Email: manager@acme.com
Department: Accounts Payable
Approval Limit: $50,000
Approval Level: 1
```

**Invitation Email Sent:**
```
You've been invited to PaymentFlow!

Company: Acme Manufacturing Corp
Role: Finance Manager
Approval Limit: $50,000

[ACCEPT & SET PASSWORD]

Temporary Password: TempPass456!@
```

**For each user:**
- Account created
- Email sent
- User sets password on first login
- MFA setup required

---

### Step 10: Optional - Add Vendors

**Admin adds suppliers:**

```
Vendor Name: "Johnson Supply Co"
Vendor Type: "Supplier"
Account Number: "987654321098"
Routing Number: "031000503"
Bank Name: "Chase"
Contact: "supplier@johnson.com"
```

**System:**
- Creates vendor record
- Runs KYC on vendor
- Can mark as "whitelisted"
- Tracks compliance

**Bulk Import:**
- Upload CSV with vendors
- System processes automatically
- Can update existing vendors

---

### Step 11: Activate Account

**Final Confirmation:**

```
Pre-activation Checklist:
✅ Email verified
✅ Bank account verified
✅ KYC compliance passed
✅ Terms & conditions accepted
✅ Payment method on file

[ACTIVATE ACCOUNT BUTTON]
```

**Activation Email:**
```
Your PaymentFlow account is now ACTIVE!

You can now:
✓ Create payments
✓ Manage approvals
✓ Invite team members
✓ Add vendors
✓ Configure workflows
✓ Access API (if PROFESSIONAL+)

Dashboard: https://app.paymentflow.com/dashboard
API Keys: https://app.paymentflow.com/settings/api

Happy processing!
```

---

### Step 12: Ready to Use! 🎉

**Company can now:**

✅ **Create Payments**
- Enter payment details
- Route to appropriate approvers
- Track status

✅ **Manage Approvals**
- Review pending approvals
- Approve/reject payments
- Add notes/comments

✅ **Team Management**
- Invite more users
- Set approval limits
- Manage permissions

✅ **Vendor Management**
- Add new vendors
- Update vendor info
- Track vendor compliance

✅ **Configure Settings**
- Set approval workflows
- Define auto-approval rules
- Manage API keys

✅ **Access Reports**
- Payment history
- Compliance reports
- Vendor analytics

---

## 📊 Database Records Created

### Registration Creates These Records:

1. **Tenant Table**
   - Company profile
   - Settings
   - Verification status
   - Billing info

2. **User Table**
   - Admin account
   - Role: TENANT_ADMIN
   - Permissions: All

3. **Account Table**
   - Bank connection
   - Account limits
   - Verification status

4. **AuditLog Table**
   - All registration steps
   - Timestamps
   - Status changes

5. **KYCSubmission Table**
   - Company info
   - Beneficial owners
   - Compliance status

---

## 🔒 Security During Registration

**Data Protection:**
- SSL/TLS encryption (all data in transit)
- Passwords hashed with bcrypt
- Account numbers encrypted at rest
- PII data masked in logs

**Verification Steps:**
- Email verification (ownership confirmation)
- Micro-deposit verification (bank account confirmation)
- KYC/AML screening (identity & legitimacy)
- MFA setup (account security)

**Audit Trail:**
- Every action logged
- Timestamps recorded
- User/system tracked
- Changes documented

---

## ⏱️ Timeline Example

```
Monday 9:00 AM
├─ Sign up: 5 minutes
├─ Select plan: 2 minutes
└─ Email verification: 5 minutes

Monday 9:15 AM
├─ Admin login: 10 minutes
├─ Change password: 5 minutes
├─ Enable MFA: 10 minutes
└─ Company setup: 10 minutes

Monday 9:50 AM
├─ Add bank account: 5 minutes
└─ Status: PENDING VERIFICATION

Tuesday 9:00 AM (next day)
├─ Micro deposits arrive
├─ Verify amounts: 2 minutes
└─ Status: ACCOUNT_VERIFIED

Tuesday 9:15 AM
├─ Submit KYC info: 10 minutes
└─ Compliance checks start

Tuesday 4:00 PM
├─ Compliance checks complete
└─ Status: COMPLIANCE_PASSED

Wednesday 9:00 AM
├─ Activate account: 1 minute
└─ Status: ACTIVE ✅

TOTAL TIME: ~24 hours
(Mostly waiting for deposits and compliance)
```

---

## 📋 Registration Checklist

**Before Signup:**
- [ ] Have company information ready
- [ ] Have bank account details
- [ ] Have tax ID/EIN
- [ ] Have company website
- [ ] Know expected monthly volume

**During Signup:**
- [ ] Fill signup form
- [ ] Select plan
- [ ] Verify email
- [ ] Create strong password
- [ ] Enable MFA

**Bank Account Setup:**
- [ ] Receive micro deposits (2-3 days)
- [ ] Verify deposit amounts
- [ ] Account verified

**KYC/Compliance:**
- [ ] Gather company legal name
- [ ] Gather tax ID
- [ ] List beneficial owners
- [ ] Describe business
- [ ] Submit KYC
- [ ] Wait for compliance (1-2 days)

**Ready to Use:**
- [ ] Receive activation email
- [ ] Log into dashboard
- [ ] Review settings
- [ ] Create first payment

---

## 💡 Tips for Smooth Registration

1. **Have information ready**
   - Speeds up the process
   - Avoids delays

2. **Keep monitor emails**
   - Important links expire
   - Compliance updates sent

3. **Enable MFA early**
   - Required for admin
   - Protects account

4. **Verify deposits promptly**
   - Delays activation
   - Simple 2-minute step

5. **Provide accurate KYC info**
   - Speeds approval
   - Avoids flags

6. **Add team members gradually**
   - Can be done anytime
   - Start with essentials

---

## 🆘 Common Issues & Solutions

**Email not received?**
- Check spam folder
- Request resend verification
- Confirm email address spelling

**Deposits not appearing?**
- Wait full 3 business days
- Check correct account
- Contact bank support

**KYC rejected?**
- Review documents
- Resubmit with corrections
- Contact support if needed

**Can't log in?**
- Reset password
- Clear browser cache
- Try different browser

**Account frozen?**
- May fail compliance
- Contact support immediately
- Provide required documents

---

## 📞 Support & Help

**Email:** support@paymentflow.com  
**Phone:** 1-800-PAYMENTS  
**Help Center:** https://help.paymentflow.com  
**Status:** https://status.paymentflow.com

---

**Ready to register? Start at:** https://app.paymentflow.com/register

**Already registered? Log in at:** https://app.paymentflow.com/login
