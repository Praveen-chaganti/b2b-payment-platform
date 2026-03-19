# B2B Payment Processing Platform - API Contracts & Integration Guide

## Overview

This document defines the REST/gRPC API contracts and integration points for the autonomous B2B payment processing platform.

---

## Part 1: Core Payment Processing APIs

### 1. Payment Request API

**Endpoint**: `POST /api/v1/payments`

**Purpose**: Submit a payment request for autonomous processing

**Request Schema**:
```json
{
  "payer_account": "ACC001",
  "payee_account": "EXT123",
  "payee_routing": "021000021",
  "payee_name": "Supplier ABC Corp",
  "amount": 25000.00,
  "currency": "USD",
  "payment_type_preference": "standard",
  "purpose": "Invoice #INV-2024-001",
  "invoice_numbers": ["INV-2024-001", "INV-2024-002"],
  "due_date": "2024-02-28",
  "metadata": {
    "department": "procurement",
    "cost_center": "CC-1234",
    "approval_id": "APR-123"
  },
  "recipient_country": "US",
  "is_recurring": false,
  "schedule": null,
  "idempotency_key": "unique-request-id-123"
}
```

**Response Schema** (202 Accepted):
```json
{
  "transaction_id": "TXN-202402280001",
  "status": "pending",
  "submitted_at": "2024-02-28T10:30:00Z",
  "estimated_completion": "2024-02-29T17:00:00Z",
  "payment_network": null,
  "agent_processing": {
    "started": true,
    "current_stage": "validation",
    "next_stage": "compliance_check"
  }
}
```

**Error Responses**:
```json
{
  "error_code": "INVALID_REQUEST",
  "message": "Missing required field: payee_routing",
  "details": {
    "missing_fields": ["payee_routing"]
  }
}
```

---

### 2. Payment Status API

**Endpoint**: `GET /api/v1/payments/{transaction_id}`

**Purpose**: Query status of a payment request

**Response Schema**:
```json
{
  "transaction_id": "TXN-202402280001",
  "status": "processing",
  "status_timeline": [
    {
      "stage": "submitted",
      "timestamp": "2024-02-28T10:30:00Z",
      "duration_seconds": 0
    },
    {
      "stage": "validated",
      "timestamp": "2024-02-28T10:30:05Z",
      "duration_seconds": 5
    },
    {
      "stage": "compliance_approved",
      "timestamp": "2024-02-28T10:30:45Z",
      "duration_seconds": 40
    },
    {
      "stage": "awaiting_approval",
      "timestamp": "2024-02-28T10:31:00Z",
      "duration_seconds": null
    }
  ],
  "payment_details": {
    "payer_account": "ACC001",
    "payee_name": "Supplier ABC Corp",
    "payee_account": "EXT123",
    "amount": 25000.00,
    "currency": "USD",
    "payment_network": null
  },
  "compliance_status": "passed",
  "fraud_risk": {
    "risk_score": 15,
    "risk_level": "low",
    "status": "approved"
  },
  "approval_status": {
    "required": true,
    "approver_roles": ["manager", "director"],
    "current_approver": "manager",
    "pending_since": "2024-02-28T10:31:00Z",
    "timeout_at": "2024-02-28T11:31:00Z"
  },
  "next_action": "Awaiting manager approval",
  "network_reference": null
}
```

---

### 3. Payment Cancellation API

**Endpoint**: `DELETE /api/v1/payments/{transaction_id}`

**Purpose**: Cancel a pending payment

**Request Schema**:
```json
{
  "reason": "duplicate_submission",
  "requested_by": "user@company.com",
  "notes": "Payment already submitted via alternative route"
}
```

**Response Schema**:
```json
{
  "transaction_id": "TXN-202402280001",
  "cancellation_status": "success",
  "cancelled_at": "2024-02-28T10:35:00Z",
  "refund_status": null,
  "message": "Payment cancelled before submission to network"
}
```

**Note**: Can only cancel if payment hasn't been submitted to payment network yet.

---

### 4. Bulk Payment API

**Endpoint**: `POST /api/v1/payments/bulk`

**Purpose**: Submit multiple payments in a single request (CSV, JSON)

**Request Schema**:
```json
{
  "batch_id": "BATCH-202402280001",
  "payer_account": "ACC001",
  "payments": [
    {
      "payee_name": "Vendor A",
      "payee_account": "EXT100",
      "payee_routing": "021000021",
      "amount": 10000.00,
      "invoice_number": "INV-001",
      "due_date": "2024-02-28"
    },
    {
      "payee_name": "Vendor B",
      "payee_account": "EXT101",
      "payee_routing": "021000021",
      "amount": 15000.00,
      "invoice_number": "INV-002",
      "due_date": "2024-02-28"
    }
  ],
  "processing_mode": "sequential",
  "approval_threshold": 50000.00
}
```

**Response Schema**:
```json
{
  "batch_id": "BATCH-202402280001",
  "batch_status": "processing",
  "submitted_at": "2024-02-28T10:30:00Z",
  "total_payments": 2,
  "total_amount": 25000.00,
  "payment_statuses": [
    {
      "transaction_id": "TXN-202402280001",
      "payee_name": "Vendor A",
      "status": "processing",
      "status_url": "/api/v1/payments/TXN-202402280001"
    },
    {
      "transaction_id": "TXN-202402280002",
      "payee_name": "Vendor B",
      "status": "processing",
      "status_url": "/api/v1/payments/TXN-202402280002"
    }
  ],
  "batch_completion_webhook": "will_notify_at_completion"
}
```

---

## Part 2: Approval & Authorization APIs

### 5. Get Pending Approvals

**Endpoint**: `GET /api/v1/approvals?status=pending&role=manager`

**Purpose**: Fetch pending approvals for a user

**Response Schema**:
```json
{
  "pending_approvals": [
    {
      "approval_id": "APR-20240228-001",
      "transaction_id": "TXN-202402280001",
      "payee_name": "Supplier ABC Corp",
      "amount": 25000.00,
      "payment_type": "wire",
      "requested_by": "john.doe@company.com",
      "submitted_at": "2024-02-28T10:31:00Z",
      "timeout_at": "2024-02-28T11:31:00Z",
      "time_remaining_minutes": 45,
      "required_approvals": 1,
      "already_approved_by": [],
      "requires_my_approval": true,
      "action_url": "/approvals/APR-20240228-001"
    }
  ],
  "total_pending": 1,
  "urgent_count": 0
}
```

---

### 6. Submit Approval Decision

**Endpoint**: `POST /api/v1/approvals/{approval_id}/decision`

**Purpose**: Approve or reject a pending payment

**Request Schema**:
```json
{
  "decision": "approved",
  "decision_notes": "Verified with PO system. Amount matches invoice.",
  "delegated_to": null
}
```

**Response Schema**:
```json
{
  "approval_id": "APR-20240228-001",
  "transaction_id": "TXN-202402280001",
  "decision": "approved",
  "decided_at": "2024-02-28T10:35:00Z",
  "decided_by": "manager@company.com",
  "next_approver": "director@company.com",
  "transaction_status": "approved",
  "message": "Approval recorded. Proceeding to director approval."
}
```

---

## Part 3: Compliance & Risk APIs

### 7. Compliance Check Results

**Endpoint**: `GET /api/v1/payments/{transaction_id}/compliance`

**Purpose**: Get detailed compliance check results

**Response Schema**:
```json
{
  "transaction_id": "TXN-202402280001",
  "overall_status": "passed",
  "checked_at": "2024-02-28T10:30:45Z",
  "compliance_checks": {
    "kyc": {
      "status": "passed",
      "kyc_level": "standard",
      "verified_date": "2024-01-15"
    },
    "aml": {
      "status": "passed",
      "aml_risk_score": 10,
      "flags": [],
      "checked_against_databases": ["FinCEN database"]
    },
    "sanctions": {
      "status": "passed",
      "lists_screened": ["OFAC SDN", "EU Consolidated", "UN Resolutions"],
      "matches_found": 0
    },
    "transaction_monitoring": {
      "status": "passed",
      "risk_score": 15,
      "anomalies": [],
      "pattern_analysis": {
        "transaction_frequency": "consistent",
        "amount_consistency": "within_normal_range",
        "recipient_profile": "established_vendor"
      }
    },
    "velocity_checks": {
      "status": "passed",
      "daily_count": 2,
      "daily_limit": 50,
      "monthly_amount": 750000.00,
      "monthly_limit": 2000000.00
    }
  },
  "manual_review_required": false
}
```

---

### 8. Fraud Risk Assessment

**Endpoint**: `GET /api/v1/payments/{transaction_id}/fraud-assessment`

**Purpose**: Get fraud risk analysis details

**Response Schema**:
```json
{
  "transaction_id": "TXN-202402280001",
  "fraud_assessment": {
    "risk_score": 15,
    "risk_level": "low",
    "recommendation": "auto_approve",
    "analyzed_at": "2024-02-28T10:30:35Z"
  },
  "similarity_analysis": {
    "similar_transactions_found": 8,
    "average_amount": 24000.00,
    "amount_variance": 4.2,
    "frequency": "monthly",
    "same_recipient": true
  },
  "anomaly_detection": {
    "anomalies": [],
    "unusual_time_of_day": false,
    "unusual_amount": false,
    "new_recipient": false
  },
  "vector_search_results": {
    "embeddings_match_count": 8,
    "avg_cosine_similarity": 0.92,
    "top_similar_transaction": "TXN-202402010001"
  }
}
```

---

## Part 4: Account Management APIs

### 9. Get Account Details

**Endpoint**: `GET /api/v1/accounts/{account_id}`

**Purpose**: Fetch account information, balances, and limits

**Response Schema**:
```json
{
  "account_id": "ACC001",
  "customer_id": "CUST001",
  "customer_name": "TechCorp Inc",
  "account_number": "****1234",
  "account_type": "treasury",
  "routing_number": "021000021",
  "currency": "USD",
  "status": "active",
  "balance": {
    "current": 500000.00,
    "available": 475000.00,
    "holds": 25000.00,
    "as_of": "2024-02-28T10:00:00Z"
  },
  "limits": {
    "daily_ach": {
      "limit": 100000.00,
      "used_today": 25000.00,
      "remaining": 75000.00
    },
    "daily_wire": {
      "limit": 1000000.00,
      "used_today": 0.00,
      "remaining": 1000000.00
    },
    "daily_rtp": {
      "limit": 50000.00,
      "used_today": 0.00,
      "remaining": 50000.00
    },
    "monthly": {
      "limit": 2000000.00,
      "used_ytd": 750000.00,
      "remaining": 1250000.00,
      "reset_date": "2024-03-01"
    }
  },
  "compliance": {
    "kyc_status": "verified",
    "kyc_verified_date": "2024-01-15",
    "aml_flagged": false,
    "aml_review_date": "2024-02-01",
    "sanctions_screened": true,
    "sanctions_screen_date": "2024-02-28"
  },
  "recent_transactions": {
    "count": 5,
    "last_7_days": 8,
    "total_last_7_days": 75000.00,
    "last_transaction": "2024-02-28T09:15:00Z"
  }
}
```

---

### 10. Update Account Limits

**Endpoint**: `PATCH /api/v1/accounts/{account_id}/limits`

**Purpose**: Update daily/monthly limits for an account

**Request Schema**:
```json
{
  "daily_ach_limit": 150000.00,
  "daily_wire_limit": 1500000.00,
  "monthly_limit": 3000000.00,
  "requested_by": "admin@company.com",
  "approval_required": true,
  "reason": "Q1 expansion plan"
}
```

**Response Schema**:
```json
{
  "account_id": "ACC001",
  "limits_updated": true,
  "change_request_id": "CHR-20240228-001",
  "approval_status": "pending",
  "previous_limits": {
    "daily_ach": 100000.00,
    "daily_wire": 1000000.00,
    "monthly": 2000000.00
  },
  "new_limits": {
    "daily_ach": 150000.00,
    "daily_wire": 1500000.00,
    "monthly": 3000000.00
  },
  "effective_date": "2024-03-01"
}
```

---

## Part 5: Settlement & Reconciliation APIs

### 11. Get Settlement Records

**Endpoint**: `GET /api/v1/settlements?date=2024-02-28&network=ach`

**Purpose**: Fetch settlement records for reconciliation

**Response Schema**:
```json
{
  "settlements": [
    {
      "settlement_id": "SETTLE-202402280001",
      "settlement_date": "2024-02-28",
      "payment_network": "ach",
      "status": "submitted",
      "transaction_count": 12,
      "total_amount": 287500.00,
      "submitted_at": "2024-02-28T17:00:00Z",
      "confirmed_at": "2024-02-29T08:30:00Z",
      "bank_statement_reference": "ACH-000123456",
      "reconciliation_status": "pending",
      "transaction_ids": [
        "TXN-202402280001",
        "TXN-202402280002"
      ]
    }
  ],
  "total_settlements": 1,
  "total_amount": 287500.00
}
```

---

### 12. Reconciliation Status

**Endpoint**: `GET /api/v1/reconciliation/status?date=2024-02-28`

**Purpose**: Get reconciliation status for a date

**Response Schema**:
```json
{
  "reconciliation_date": "2024-02-28",
  "overall_status": "in_progress",
  "submitted_settlements": 3,
  "matched_settlements": 2,
  "unmatched_settlements": 1,
  "variance_count": 0,
  "details": {
    "ach": {
      "submitted": 1,
      "matched": 1,
      "unmatched": 0
    },
    "wire": {
      "submitted": 1,
      "matched": 1,
      "unmatched": 0
    },
    "rtp": {
      "submitted": 1,
      "matched": 0,
      "unmatched": 1
    }
  },
  "next_steps": "Investigating RTP settlement discrepancy"
}
```

---

## Part 6: Webhooks & Event Streaming

### 13. Webhook Events

**Payment Status Change Event**:
```json
{
  "event_id": "EVT-20240228-001",
  "event_type": "payment.status_changed",
  "timestamp": "2024-02-28T10:35:00Z",
  "data": {
    "transaction_id": "TXN-202402280001",
    "previous_status": "awaiting_approval",
    "new_status": "approved",
    "changed_by": "manager@company.com",
    "details": {
      "payer_account": "ACC001",
      "payee_name": "Supplier ABC Corp",
      "amount": 25000.00
    }
  }
}
```

**Payment Settlement Event**:
```json
{
  "event_id": "EVT-20240229-001",
  "event_type": "payment.settled",
  "timestamp": "2024-02-29T08:30:00Z",
  "data": {
    "transaction_id": "TXN-202402280001",
    "settlement_date": "2024-02-29",
    "network_reference": "ACH-000123456",
    "confirmation": {
      "confirmed_at": "2024-02-29T08:30:00Z",
      "bank_reference": "BK-12345678"
    }
  }
}
```

**Webhook Subscription**:
```
POST /api/v1/webhooks/subscribe

{
  "events": ["payment.status_changed", "payment.settled", "approval.pending"],
  "webhook_url": "https://company.com/webhooks/payments",
  "retry_policy": "exponential_backoff",
  "max_retries": 5
}
```

---

## Part 7: Error Handling & Status Codes

### Standard Error Response
```json
{
  "error_code": "PAYMENT_PROCESSING_ERROR",
  "message": "Payment processing failed",
  "details": {
    "field": "payee_routing",
    "issue": "Invalid routing number",
    "suggestion": "Format: 9-digit routing number"
  },
  "trace_id": "trace-12345-abcde",
  "documentation_url": "https://docs.payment-system.com/errors/PAYMENT_PROCESSING_ERROR"
}
```

### HTTP Status Codes
- `202 Accepted` - Payment submitted for processing
- `200 OK` - Successful GET/query
- `400 Bad Request` - Invalid request format
- `401 Unauthorized` - Authentication failed
- `403 Forbidden` - Insufficient permissions
- `404 Not Found` - Resource not found
- `409 Conflict` - Duplicate request (idempotency key collision)
- `422 Unprocessable Entity` - Business rule violation
- `429 Too Many Requests` - Rate limit exceeded
- `500 Internal Server Error` - Server error

---

## Part 8: Rate Limiting & Throttling

```
X-RateLimit-Limit: 1000
X-RateLimit-Remaining: 999
X-RateLimit-Reset: 1709067600
X-RateLimit-RetryAfter: 60
```

**Limits**:
- 1,000 requests/minute per API key
- 10,000 requests/hour per account
- 100 concurrent transactions per account

---

## Part 9: Authentication & Security

### API Key Authentication
```
Authorization: Bearer sk_live_xxxxx
```

### OAuth 2.0 (for user-facing integrations)
```
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

### Required Headers
```
Content-Type: application/json
Authorization: Bearer <token>
Idempotency-Key: unique-request-id-123
X-Request-ID: unique-trace-id
```

---

## Part 10: Implementation Checklist

- [ ] Deploy payment agent infrastructure (Lambda, DynamoDB, Qdrant)
- [ ] Implement payment network integrations (ACH, Wire, RTP, SWIFT)
- [ ] Set up approval workflow engine (Temporal)
- [ ] Configure compliance & fraud detection
- [ ] Implement webhook event system
- [ ] Create monitoring & alerting
- [ ] Set up audit logging
- [ ] Load test at 10,000+ TPS
- [ ] Conduct security audit & penetration testing
- [ ] Obtain regulatory approvals (MSB license, state licenses)
- [ ] White-label API documentation
- [ ] Customer onboarding & training

---

## Example: End-to-End Payment Flow

```bash
# 1. Submit payment
curl -X POST https://api.payment-system.com/api/v1/payments \
  -H "Authorization: Bearer sk_live_xxxxx" \
  -H "Content-Type: application/json" \
  -d '{
    "payer_account": "ACC001",
    "payee_name": "Supplier ABC",
    "payee_account": "EXT123",
    "payee_routing": "021000021",
    "amount": 25000,
    "purpose": "Invoice INV-001"
  }'

# Response: {"transaction_id": "TXN-202402280001", "status": "pending"}

# 2. Check status
curl https://api.payment-system.com/api/v1/payments/TXN-202402280001 \
  -H "Authorization: Bearer sk_live_xxxxx"

# Response: {"status": "awaiting_approval", "approval_status": {...}}

# 3. Approve (if needed)
curl -X POST https://api.payment-system.com/api/v1/approvals/APR-001/decision \
  -H "Authorization: Bearer sk_live_xxxxx" \
  -d '{"decision": "approved"}'

# 4. Payment processes autonomously and settles

# 5. Webhook notified when settled
# POST https://company.com/webhooks/payments with settlement data
```

---

This comprehensive API design ensures seamless integration with B2B platforms, accounting systems, and treasury management tools.
