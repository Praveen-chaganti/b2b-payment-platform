# B2B Payment Platform - Security, Compliance & Deployment Guide

## Part 1: Security Architecture

### 1.1 Data Security

#### Encryption at Rest
```python
# Using AWS KMS for key management
import boto3
from cryptography.fernet import Fernet

kms_client = boto3.client('kms', region_name='us-east-1')

class SecureDataStore:
    def __init__(self):
        self.kms_key_id = "arn:aws:kms:us-east-1:123456789:key/12345678"
    
    def encrypt_sensitive_field(self, data: str, field_name: str) -> str:
        """
        Encrypt sensitive fields (account numbers, routing, etc)
        """
        # For card numbers: use Tokenization instead of encrypting
        if field_name == "card_number":
            return f"tok_{self._generate_token()}"
        
        # For account numbers: encrypt with KMS
        response = kms_client.encrypt(
            KeyId=self.kms_key_id,
            Plaintext=data.encode()
        )
        return response['CiphertextBlob'].hex()
    
    def decrypt_sensitive_field(self, encrypted_data: str) -> str:
        """Decrypt sensitive fields"""
        response = kms_client.decrypt(
            CiphertextBlob=bytes.fromhex(encrypted_data)
        )
        return response['Plaintext'].decode()
    
    def _generate_token(self) -> str:
        import secrets
        return secrets.token_urlsafe(32)


# DynamoDB encryption at rest (enabled by default)
dynamodb_encryption_config = {
    "SSESpecification": {
        "Enabled": True,
        "SSEType": "KMS",
        "KMSMasterKeyId": "arn:aws:kms:us-east-1:123456789:key/12345678"
    }
}

# S3 encryption for audit logs
s3_encryption_config = {
    "Rules": [
        {
            "ApplyServerSideEncryptionByDefault": {
                "SSEAlgorithm": "aws:kms",
                "KMSMasterKeyID": "arn:aws:kms:us-east-1:123456789:key/12345678"
            }
        }
    ]
}
```

#### Encryption in Transit
```python
# Enforce TLS 1.2+ for all connections
import ssl

class SecureTransport:
    @staticmethod
    def get_ssl_context():
        context = ssl.create_default_context()
        context.minimum_version = ssl.TLSVersion.TLSv1_2
        context.maximum_version = ssl.TLSVersion.TLSv1_3
        context.check_hostname = True
        context.verify_mode = ssl.CERT_REQUIRED
        return context

# mTLS for inter-service communication
mtls_config = {
    "client_cert": "/etc/certs/client-cert.pem",
    "client_key": "/etc/certs/client-key.pem",
    "ca_cert": "/etc/certs/ca-cert.pem",
    "verify_peer": True
}
```

### 1.2 Access Control

#### Role-Based Access Control (RBAC)
```python
from enum import Enum
from typing import List

class Role(Enum):
    ADMIN = "admin"
    DIRECTOR = "director"
    MANAGER = "manager"
    ACCOUNTANT = "accountant"
    VIEWER = "viewer"
    API_CLIENT = "api_client"

class Permission(Enum):
    CREATE_PAYMENT = "payment:create"
    APPROVE_PAYMENT = "payment:approve"
    VIEW_PAYMENT = "payment:view"
    CANCEL_PAYMENT = "payment:cancel"
    VIEW_COMPLIANCE = "compliance:view"
    MANAGE_ACCOUNTS = "account:manage"
    VIEW_REPORTS = "report:view"

ROLE_PERMISSIONS = {
    Role.ADMIN: [
        Permission.CREATE_PAYMENT,
        Permission.APPROVE_PAYMENT,
        Permission.VIEW_PAYMENT,
        Permission.CANCEL_PAYMENT,
        Permission.VIEW_COMPLIANCE,
        Permission.MANAGE_ACCOUNTS,
        Permission.VIEW_REPORTS,
    ],
    Role.DIRECTOR: [
        Permission.APPROVE_PAYMENT,
        Permission.VIEW_PAYMENT,
        Permission.VIEW_COMPLIANCE,
        Permission.VIEW_REPORTS,
    ],
    Role.MANAGER: [
        Permission.CREATE_PAYMENT,
        Permission.APPROVE_PAYMENT,
        Permission.VIEW_PAYMENT,
        Permission.VIEW_REPORTS,
    ],
    Role.ACCOUNTANT: [
        Permission.CREATE_PAYMENT,
        Permission.VIEW_PAYMENT,
        Permission.VIEW_REPORTS,
    ],
    Role.VIEWER: [
        Permission.VIEW_PAYMENT,
        Permission.VIEW_REPORTS,
    ],
}

class AccessControl:
    @staticmethod
    def check_permission(user_role: Role, required_permission: Permission) -> bool:
        """Check if user has required permission"""
        return required_permission in ROLE_PERMISSIONS.get(user_role, [])
    
    @staticmethod
    def enforce_access_control(required_permission: Permission):
        """Decorator to enforce access control on endpoints"""
        def decorator(func):
            def wrapper(*args, user_role: Role, **kwargs):
                if not AccessControl.check_permission(user_role, required_permission):
                    raise PermissionError(f"User lacks {required_permission.value}")
                return func(*args, **kwargs)
            return wrapper
        return decorator
```

#### Secrets Management (HashiCorp Vault)
```python
import hvac
import os

class SecretsManager:
    def __init__(self):
        self.client = hvac.Client(
            url=os.getenv('VAULT_ADDR', 'https://vault.internal:8200'),
            token=os.getenv('VAULT_TOKEN'),
            verify=True  # Verify TLS certificate
        )
    
    def get_api_key(self, key_name: str) -> str:
        """Retrieve API key from Vault"""
        secret = self.client.secrets.kv.v2.read_secret_version(
            path=f"api-keys/{key_name}"
        )
        return secret['data']['data']['value']
    
    def get_database_credentials(self, db_name: str) -> dict:
        """Get dynamically generated database credentials"""
        secret = self.client.secrets.database.generate_credentials(
            name=f"{db_name}-role"
        )
        return {
            "username": secret['data']['username'],
            "password": secret['data']['password']
        }
    
    def rotate_secrets(self):
        """Rotate API keys and credentials regularly"""
        # Called by CloudWatch Events (daily)
        pass
```

### 1.3 Authentication & Authorization

```python
from jose import JWTError, jwt
from datetime import datetime, timedelta
from fastapi import Depends, HTTPException, status
import os

class AuthenticationService:
    SECRET_KEY = os.getenv("JWT_SECRET_KEY")
    ALGORITHM = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES = 30
    
    @staticmethod
    def create_access_token(user_id: str, role: Role, expires_delta: timedelta = None):
        """Create JWT token"""
        if expires_delta is None:
            expires_delta = timedelta(
                minutes=AuthenticationService.ACCESS_TOKEN_EXPIRE_MINUTES
            )
        
        expire = datetime.utcnow() + expires_delta
        to_encode = {
            "sub": user_id,
            "role": role.value,
            "exp": expire,
            "iat": datetime.utcnow(),
            "jti": str(uuid.uuid4())  # Unique token ID for revocation
        }
        
        encoded_jwt = jwt.encode(
            to_encode,
            AuthenticationService.SECRET_KEY,
            algorithm=AuthenticationService.ALGORITHM
        )
        return encoded_jwt
    
    @staticmethod
    def verify_token(token: str):
        """Verify JWT token"""
        try:
            payload = jwt.decode(
                token,
                AuthenticationService.SECRET_KEY,
                algorithms=[AuthenticationService.ALGORITHM]
            )
            user_id: str = payload.get("sub")
            role_str: str = payload.get("role")
            
            if user_id is None:
                raise HTTPException(status_code=401, detail="Invalid token")
            
            # Check token revocation list
            if TokenRevocationService.is_revoked(payload.get("jti")):
                raise HTTPException(status_code=401, detail="Token revoked")
            
            return {
                "user_id": user_id,
                "role": Role(role_str)
            }
        except JWTError:
            raise HTTPException(status_code=401, detail="Invalid token")


class TokenRevocationService:
    """Track revoked tokens (Redis-backed)"""
    def __init__(self):
        self.redis_client = redis.Redis(host='localhost', port=6379)
    
    @staticmethod
    def revoke_token(jti: str, expire_at: datetime):
        """Add token to revocation list"""
        ttl = int((expire_at - datetime.utcnow()).total_seconds())
        TokenRevocationService.redis_client.setex(
            f"revoked_token:{jti}",
            ttl,
            "1"
        )
    
    @staticmethod
    def is_revoked(jti: str) -> bool:
        """Check if token is revoked"""
        return TokenRevocationService.redis_client.exists(f"revoked_token:{jti}") > 0
```

### 1.4 API Security

```python
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from slowapi import Limiter
from slowapi.util import get_remote_address
import logging

app = FastAPI()

# CORS configuration (restrict to known domains)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://app.company.com",
        "https://dashboard.company.com"
    ],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Content-Type", "Authorization"],
    expose_headers=["X-Request-ID"],
    max_age=3600
)

# Rate limiting
limiter = Limiter(key_func=get_remote_address)
app.state.limiter = limiter

@app.post("/api/v1/payments")
@limiter.limit("100/minute")
async def create_payment(request: Request, payment: PaymentRequest):
    """Rate-limited payment creation"""
    pass

# Input validation & sanitization
from pydantic import BaseModel, validator

class PaymentRequest(BaseModel):
    payer_account: str
    amount: float
    purpose: str
    
    @validator('payer_account')
    def validate_account(cls, v):
        # Only alphanumeric, no SQL injection
        if not v.replace('-', '').replace('_', '').isalnum():
            raise ValueError('Invalid account format')
        if len(v) > 50:
            raise ValueError('Account ID too long')
        return v
    
    @validator('amount')
    def validate_amount(cls, v):
        if v <= 0 or v > 999999999:
            raise ValueError('Invalid amount')
        return v
    
    @validator('purpose')
    def validate_purpose(cls, v):
        # Remove any HTML/JS
        if '<' in v or '>' in v or 'script' in v.lower():
            raise ValueError('Invalid characters in purpose')
        return v[:500]  # Truncate

# Security headers
@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-XSS-Protection"] = "1; mode=block"
    response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    response.headers["Content-Security-Policy"] = "default-src 'self'"
    return response
```

---

## Part 2: Regulatory Compliance

### 2.1 Payment Network Compliance

#### ACH Network Rules
```python
class ACHCompliance:
    """Enforce ACH operating rules (NACHA)"""
    
    # Transaction types
    ALLOWED_TRANSACTION_CODES = [
        "22",  # Credit, Checking
        "23",  # Credit, Savings
        "27",  # Debit, Checking
        "28",  # Debit, Savings
    ]
    
    # Limits
    ACH_AMOUNT_LIMIT = 25_000_000  # $25M default
    
    # Timing rules
    BANKING_DAY_CUTOFF = "16:30"  # 4:30 PM ET
    
    @staticmethod
    def validate_ach_transaction(transaction: Transaction) -> dict:
        """Validate against ACH rules"""
        issues = []
        
        # Check transaction code
        if transaction.transaction_code not in ACHCompliance.ALLOWED_TRANSACTION_CODES:
            issues.append(f"Invalid transaction code: {transaction.transaction_code}")
        
        # Check amount
        if transaction.amount > ACHCompliance.ACH_AMOUNT_LIMIT:
            issues.append(f"Amount exceeds ACH limit: ${transaction.amount}")
        
        # Check account number format (10 digits)
        if not transaction.payee_account.isdigit() or len(transaction.payee_account) != 10:
            issues.append("Invalid payee account number format (must be 10 digits)")
        
        # Check routing number (9 digits)
        if not transaction.payee_routing.isdigit() or len(transaction.payee_routing) != 9:
            issues.append("Invalid routing number format (must be 9 digits)")
        
        # Check company identification (10 characters)
        if len(transaction.company_id) > 10:
            issues.append("Company ID exceeds 10 characters")
        
        # Check filing deadline (must be submitted 1 day in advance)
        if transaction.effective_date <= datetime.now():
            issues.append("Effective date must be at least 1 day in the future")
        
        return {
            "valid": len(issues) == 0,
            "issues": issues
        }


class WireCompliance:
    """Federal Wire Transfer Rules"""
    
    WIRE_AMOUNT_MINIMUM = 1  # No minimum
    # No standard maximum
    
    # OFAC compliance required for all wires
    REQUIRES_SANCTIONS_SCREENING = True
    
    # Beneficiary information requirements
    REQUIRED_BENEFICIARY_FIELDS = [
        "name",
        "account_number",
        "bank_routing_or_swift"
    ]
    
    @staticmethod
    def validate_wire_transaction(transaction: Transaction) -> dict:
        """Validate against wire rules"""
        issues = []
        
        # Check beneficiary info
        for field in WireCompliance.REQUIRED_BENEFICIARY_FIELDS:
            if not getattr(transaction, f"payee_{field}", None):
                issues.append(f"Missing beneficiary field: {field}")
        
        # For international: require SWIFT code
        if transaction.destination_country != "US":
            if not transaction.swift_code:
                issues.append("SWIFT code required for international wires")
        
        return {
            "valid": len(issues) == 0,
            "issues": issues
        }
```

### 2.2 AML/KYC Compliance

```python
from datetime import datetime, timedelta

class AMLKYCCompliance:
    """Anti-Money Laundering & Know Your Customer"""
    
    # Transaction reporting threshold
    REPORTING_THRESHOLD = 10_000  # $10,000 must be reported
    
    # Suspicious activity threshold
    SUSPICIOUS_ACTIVITY_THRESHOLD = 5_000  # $5,000 SAR threshold
    
    @staticmethod
    def calculate_aml_risk_score(transaction: Transaction, account: Account) -> dict:
        """
        Multi-factor AML risk assessment
        """
        risk_score = 0
        flags = []
        
        # Transaction structuring (smurfing)
        recent_transactions = get_account_transactions_last_24h(account.account_id)
        recent_total = sum(t.amount for t in recent_transactions)
        
        if (recent_total < REPORTING_THRESHOLD and 
            transaction.amount + recent_total >= REPORTING_THRESHOLD):
            risk_score += 20
            flags.append("possible_structuring")
        
        # Unusual amount for account
        account_avg_amount = get_account_average_transaction(account.account_id)
        if transaction.amount > (account_avg_amount * 3):
            risk_score += 15
            flags.append("unusual_amount")
        
        # New beneficiary
        if not account_has_previous_transaction_with(account.account_id, 
                                                     transaction.payee_account):
            risk_score += 10
            flags.append("new_beneficiary")
        
        # High-risk jurisdiction
        HIGH_RISK_COUNTRIES = ["KP", "IR", "CU", "SY"]  # OFAC
        if transaction.destination_country in HIGH_RISK_COUNTRIES:
            risk_score += 50
            flags.append("high_risk_country")
        
        # Round-tripping
        similar_reverse_txn = find_similar_reverse_transaction(
            account.account_id,
            transaction.payee_account,
            transaction.amount,
            days_back=7
        )
        if similar_reverse_txn:
            risk_score += 25
            flags.append("possible_round_tripping")
        
        # Velocity check
        transactions_today = len(recent_transactions)
        if transactions_today > 10:
            risk_score += 15
            flags.append("high_velocity")
        
        return {
            "aml_risk_score": min(risk_score, 100),
            "risk_level": "high" if risk_score >= 60 else "medium" if risk_score >= 30 else "low",
            "flags": flags,
            "action_required": risk_score >= 60
        }
    
    @staticmethod
    def file_sar(transaction: Transaction, reason: str):
        """
        File Suspicious Activity Report with FinCEN
        """
        sar = {
            "filing_date": datetime.now().isoformat(),
            "report_id": generate_unique_id(),
            "institution_name": "PaymentCorp",
            "filer_contact": "compliance@paymentcorp.com",
            
            "suspect_individual": {
                "name": transaction.payer_name,
                "address": transaction.payer_address,
                "ssn": masked_ssn(transaction.payer_ssn)  # Last 4 only
            },
            
            "transaction_details": {
                "transaction_id": transaction.transaction_id,
                "amount": transaction.amount,
                "date": transaction.created_at.isoformat(),
                "description": reason
            },
            
            "narrative": f"Suspicious activity detected. Risk factors: {reason}",
            "status": "filed"
        }
        
        # Would submit to FinCEN via secure portal
        return sar


class KYCVerification:
    """Know Your Customer verification"""
    
    # Required for all accounts
    KYC_REQUIRED = True
    
    # Re-verification intervals
    KYC_REVERIFICATION_INTERVAL = 365  # Days
    
    @staticmethod
    def verify_customer(customer_id: str, kyc_data: dict) -> dict:
        """
        Perform KYC verification
        """
        verification_results = {
            "customer_id": customer_id,
            "verified": False,
            "verification_date": datetime.now().isoformat(),
            "checks": {}
        }
        
        # 1. Identity verification
        identity_check = KYCVerification._verify_identity(kyc_data)
        verification_results["checks"]["identity"] = identity_check
        
        # 2. Address verification
        address_check = KYCVerification._verify_address(kyc_data)
        verification_results["checks"]["address"] = address_check
        
        # 3. Beneficial ownership (if entity)
        if kyc_data.get("entity_type") == "business":
            bo_check = KYCVerification._verify_beneficial_ownership(kyc_data)
            verification_results["checks"]["beneficial_ownership"] = bo_check
        
        # Overall verification
        verification_results["verified"] = all(
            check.get("verified", False) 
            for check in verification_results["checks"].values()
        )
        
        return verification_results
    
    @staticmethod
    def _verify_identity(kyc_data: dict) -> dict:
        """Verify identity against government ID"""
        # Would integrate with ID verification service
        # (e.g., IDology, Equifax, etc.)
        return {
            "verified": True,
            "method": "government_id",
            "document_type": "driver_license",
            "match_score": 0.99
        }
    
    @staticmethod
    def _verify_address(kyc_data: dict) -> dict:
        """Verify address against utility bill or DMV"""
        return {
            "verified": True,
            "method": "address_lookup",
            "data_source": "USPS",
            "match_score": 0.95
        }
    
    @staticmethod
    def _verify_beneficial_ownership(kyc_data: dict) -> dict:
        """Verify beneficial ownership for business entities"""
        return {
            "verified": True,
            "ultimate_beneficial_owners": kyc_data.get("owners", []),
            "verified_against": "Secretary of State records"
        }
```

### 2.3 Regulatory Reporting

```python
from datetime import datetime, timedelta
from enum import Enum

class RegulatoryReport(Enum):
    CURRENCY_TRANSACTION_REPORT = "CTR"  # Transactions >= $10k
    SUSPICIOUS_ACTIVITY_REPORT = "SAR"   # Suspicious activity
    DAILY_SETTLEMENT_FILE = "DSF"        # Daily ACH/Wire settlements
    QUARTERLY_COMPLIANCE = "QCR"         # Quarterly compliance report

class RegulatoryReporter:
    """Generate and file regulatory reports"""
    
    @staticmethod
    def generate_daily_settlement_report(date: datetime) -> str:
        """
        Generate daily settlement report for all payment networks
        Files with Federal Reserve
        """
        settlements = get_settlements_for_date(date)
        
        report = {
            "report_date": date.date().isoformat(),
            "report_type": RegulatoryReport.DAILY_SETTLEMENT_FILE.value,
            "generated_at": datetime.now().isoformat(),
            
            "ach_summary": {
                "total_transactions": len([s for s in settlements if s.network == "ACH"]),
                "total_amount": sum(s.amount for s in settlements if s.network == "ACH"),
                "settlement_status": "confirmed"
            },
            
            "wire_summary": {
                "total_transactions": len([s for s in settlements if s.network == "Wire"]),
                "total_amount": sum(s.amount for s in settlements if s.network == "Wire"),
                "settlement_status": "confirmed"
            },
            
            "rtp_summary": {
                "total_transactions": len([s for s in settlements if s.network == "RTP"]),
                "total_amount": sum(s.amount for s in settlements if s.network == "RTP"),
                "settlement_status": "confirmed"
            }
        }
        
        return json.dumps(report)
    
    @staticmethod
    def generate_ctr(transaction: Transaction) -> dict:
        """Generate Currency Transaction Report for transactions >= $10,000"""
        
        if transaction.amount < 10_000:
            return None  # Not required
        
        ctr = {
            "report_type": "CTR",
            "filing_date": datetime.now().date().isoformat(),
            "transaction_date": transaction.created_at.date().isoformat(),
            "institution_name": "PaymentCorp",
            
            "transaction": {
                "transaction_id": transaction.transaction_id,
                "amount": transaction.amount,
                "currency": transaction.currency,
                "type": transaction.payment_type.upper()
            },
            
            "individual": {
                "name": transaction.payer_name,
                "ssn": masked_ssn(transaction.payer_ssn),
                "address": transaction.payer_address
            },
            
            "depository_institution": {
                "name": "PaymentCorp Inc",
                "ein": "12-3456789"
            }
        }
        
        # File with FinCEN BSA e-filing
        return ctr
    
    @staticmethod
    def generate_quarterly_compliance_report(quarter: int, year: int) -> str:
        """
        Generate quarterly compliance report
        Includes:
        - Total transactions
        - Compliance violations
        - KYC/AML activity
        - Regulatory breaches
        """
        start_date = datetime(year, (quarter-1)*3+1, 1)
        end_date = start_date + timedelta(days=90)
        
        transactions = get_transactions_in_range(start_date, end_date)
        
        report = {
            "reporting_period": f"Q{quarter} {year}",
            "institution": "PaymentCorp Inc",
            "generated_at": datetime.now().isoformat(),
            
            "transaction_summary": {
                "total_transactions": len(transactions),
                "total_volume": sum(t.amount for t in transactions),
                "average_transaction": sum(t.amount for t in transactions) / len(transactions) if transactions else 0
            },
            
            "compliance_metrics": {
                "kyc_verifications": len([t for t in transactions if t.kyc_verified]),
                "aml_flags": len([t for t in transactions if t.aml_flagged]),
                "sars_filed": count_sars_filed(start_date, end_date),
                "ctrs_filed": count_ctrs_filed(start_date, end_date),
                "compliance_violations": 0
            },
            
            "audit_trail": {
                "transactions_logged": len(transactions),
                "audit_queries_made": count_audit_queries(start_date, end_date),
                "access_violations": 0
            }
        }
        
        return json.dumps(report, indent=2)
```

---

## Part 3: Deployment & Operations

### 3.1 Infrastructure as Code

```yaml
# CloudFormation / Terraform
# terraform/main.tf

terraform {
  required_version = ">= 1.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
  
  backend "s3" {
    bucket         = "tf-state-payment-platform"
    key            = "prod/terraform.tfstate"
    region         = "us-east-1"
    encrypt        = true
    dynamodb_table = "terraform-locks"
  }
}

provider "aws" {
  region = "us-east-1"
  
  default_tags {
    tags = {
      Environment = "production"
      ManagedBy   = "Terraform"
      Project     = "B2B Payment Platform"
    }
  }
}

# Lambda for payment agent
resource "aws_lambda_function" "payment_agent" {
  filename      = "lambda_deployment.zip"
  function_name = "b2b-payment-agent"
  role          = aws_iam_role.lambda_role.arn
  handler       = "payment_agent.lambda_handler"
  runtime       = "python3.11"
  timeout       = 60
  memory_size   = 512
  
  environment {
    variables = {
      ANTHROPIC_API_KEY = aws_secretsmanager_secret.anthropic_key.arn
      DYNAMODB_TABLE    = aws_dynamodb_table.transactions.name
      QDRANT_URL        = aws_opensearchserverless_collection.fraud_db.endpoint
    }
  }
  
  vpc_config {
    subnet_ids         = [aws_subnet.private1.id, aws_subnet.private2.id]
    security_group_ids = [aws_security_group.lambda_sg.id]
  }
  
  layers = [aws_lambda_layer_version.dependencies.arn]
}

# DynamoDB tables
resource "aws_dynamodb_table" "transactions" {
  name           = "b2b-payment-transactions"
  billing_mode   = "PAY_PER_REQUEST"
  hash_key       = "transaction_id"
  range_key      = "created_at"
  
  stream_specification {
    stream_view_type = "NEW_AND_OLD_IMAGES"
  }
  
  server_side_encryption {
    enabled     = true
    kms_key_arn = aws_kms_key.dynamodb_key.arn
  }
  
  point_in_time_recovery_specification {
    enabled = true
  }
  
  attribute {
    name = "transaction_id"
    type = "S"
  }
  
  attribute {
    name = "created_at"
    type = "N"
  }
  
  attribute {
    name = "payer_account_id"
    type = "S"
  }
  
  global_secondary_index {
    name            = "payer-index"
    hash_key        = "payer_account_id"
    range_key       = "created_at"
    projection_type = "ALL"
  }
}

# Qdrant for fraud detection
resource "aws_opensearchserverless_collection" "fraud_db" {
  name = "b2b-payment-fraud-vectors"
  type = "VECTORSEARCH"
}

# Secrets Manager
resource "aws_secretsmanager_secret" "anthropic_key" {
  name_prefix             = "b2b-payment-anthropic-"
  recovery_window_in_days = 7
}

# CloudWatch for logging
resource "aws_cloudwatch_log_group" "payment_logs" {
  name              = "/aws/lambda/b2b-payment-agent"
  retention_in_days = 30
  
  kms_key_id = aws_kms_key.logs_key.arn
}

# SNS for alerts
resource "aws_sns_topic" "payment_alerts" {
  name = "b2b-payment-alerts"
}

resource "aws_sns_topic_subscription" "alerts_email" {
  topic_arn = aws_sns_topic.payment_alerts.arn
  protocol  = "email"
  endpoint  = "ops@company.com"
}
```

### 3.2 Monitoring & Alerting

```python
import boto3
from datetime import datetime
import json

class MonitoringService:
    def __init__(self):
        self.cloudwatch = boto3.client('cloudwatch')
        self.sns = boto3.client('sns')
    
    def publish_metrics(self, metrics: dict):
        """Publish custom metrics to CloudWatch"""
        metric_data = [
            {
                'MetricName': 'PaymentProcessingTime',
                'Value': metrics['processing_time_ms'],
                'Unit': 'Milliseconds',
                'Timestamp': datetime.now()
            },
            {
                'MetricName': 'PaymentSuccessRate',
                'Value': metrics['success_rate'] * 100,
                'Unit': 'Percent',
                'Timestamp': datetime.now()
            },
            {
                'MetricName': 'ComplianceCheckTime',
                'Value': metrics['compliance_time_ms'],
                'Unit': 'Milliseconds',
                'Timestamp': datetime.now()
            },
            {
                'MetricName': 'AMLRiskScore',
                'Value': metrics['avg_aml_risk_score'],
                'Unit': 'Count',
                'Timestamp': datetime.now()
            }
        ]
        
        self.cloudwatch.put_metric_data(
            Namespace='B2BPaymentPlatform',
            MetricData=metric_data
        )
    
    def create_alarms(self):
        """Create alarms for critical metrics"""
        
        # High error rate alarm
        self.cloudwatch.put_metric_alarm(
            AlarmName='PaymentErrorRateHigh',
            MetricName='PaymentSuccessRate',
            Namespace='B2BPaymentPlatform',
            Statistic='Average',
            Period=300,
            EvaluationPeriods=2,
            Threshold=95,
            ComparisonOperator='LessThanThreshold',
            AlarmActions=[f"arn:aws:sns:us-east-1:123456789:b2b-payment-alerts"]
        )
        
        # Settlement delay alarm
        self.cloudwatch.put_metric_alarm(
            AlarmName='SettlementDelayDetected',
            MetricName='SettlementTime',
            Namespace='B2BPaymentPlatform',
            Statistic='Maximum',
            Period=3600,
            Threshold=86400,  # 24 hours
            ComparisonOperator='GreaterThanThreshold',
            AlarmActions=[f"arn:aws:sns:us-east-1:123456789:b2b-payment-alerts"]
        )
    
    def send_alert(self, severity: str, message: str, details: dict = None):
        """Send alert via SNS"""
        subject = f"[{severity}] B2B Payment Platform Alert"
        body = f"""
        {message}
        
        Timestamp: {datetime.now().isoformat()}
        Details: {json.dumps(details, indent=2) if details else 'None'}
        """
        
        self.sns.publish(
            TopicArn='arn:aws:sns:us-east-1:123456789:b2b-payment-alerts',
            Subject=subject,
            Message=body
        )
```

### 3.3 Disaster Recovery & Business Continuity

```yaml
# Backup & Recovery Strategy

backup_strategy:
  dynamodb:
    # Point-in-time recovery enabled
    automatic_backups: true
    retention_days: 35
    cross_region_backup: true
    backup_region: "us-west-2"
  
  s3_audit_logs:
    versioning: enabled
    cross_region_replication: true
    replication_region: "us-west-2"
    backup_schedule: "daily"
  
  qdrant_fraud_db:
    snapshot_frequency: "daily"
    retention_days: 30
    backup_location: "s3://backups/qdrant"

rto_rpo:
  # Recovery Time Objective
  rto_minutes: 15
  
  # Recovery Point Objective
  rpo_minutes: 5
  
  # How to achieve:
  # - Lambda auto-scales across AZs
  # - DynamoDB multi-region failover
  # - Read replicas in standby region
  # - Automated failover with Route53 health checks

failover_plan:
  # Automated failover triggered by:
  # - Region health check failure
  # - Application error rate > 5% for 5 minutes
  # - Database unavailability
  
  steps:
    1. CloudWatch alarm triggers failover
    2. Route53 routes traffic to standby region
    3. DynamoDB streams replicate data
    4. Lambda functions activate in new region
    5. All payments re-submit to payment networks
    6. Compliance checks re-run
    7. Alerts sent to operations team
```

---

## Part 4: Deployment Checklist

- [ ] **Infrastructure**
  - [ ] AWS account setup with MFA, billing alerts
  - [ ] VPC, subnets, security groups configured
  - [ ] RDS/DynamoDB provisioned with encryption
  - [ ] Qdrant cluster deployed with replication
  - [ ] Load balancers, auto-scaling groups set up

- [ ] **Security**
  - [ ] Secrets stored in Vault/Secrets Manager
  - [ ] TLS certificates issued and auto-renewal configured
  - [ ] IAM roles/policies reviewed and restricted
  - [ ] WAF rules deployed
  - [ ] CloudTrail logging enabled
  - [ ] VPC Flow Logs enabled

- [ ] **Compliance**
  - [ ] KYC templates created
  - [ ] AML/Sanctions screening integrated
  - [ ] Audit logging implemented
  - [ ] Regulatory reporting configured
  - [ ] Data retention policies set
  - [ ] GDPR/CCPA compliance verified

- [ ] **Testing**
  - [ ] Unit tests (90%+ coverage)
  - [ ] Integration tests with payment networks
  - [ ] Load testing (10,000+ TPS)
  - [ ] Security testing / penetration test
  - [ ] Chaos engineering (failure scenarios)
  - [ ] Disaster recovery test

- [ ] **Monitoring**
  - [ ] CloudWatch dashboards
  - [ ] Alarms for critical metrics
  - [ ] Log aggregation (ELK/Datadog)
  - [ ] APM instrumentation (DataDog/NewRelic)
  - [ ] Uptime monitoring

- [ ] **Operations**
  - [ ] On-call rotations
  - [ ] Runbooks for common issues
  - [ ] Incident response plan
  - [ ] Change management process
  - [ ] Documentation complete
  - [ ] Team training completed

---

This deployment guide ensures enterprise-grade security, compliance, and reliability for your B2B payment platform.
