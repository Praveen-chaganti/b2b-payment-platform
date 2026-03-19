"""
B2B Payment Processing Agent
Uses Claude Opus 4.5 as autonomous decision-maker with tool use pattern
"""

import anthropic
import json
from typing import Any
from datetime import datetime, timedelta
from dataclasses import dataclass
import hashlib

# Initialize client
client = anthropic.Anthropic()

# ============= Data Models =============

@dataclass
class PaymentRequest:
    payer_account: str
    payee_account: str
    payee_routing: str
    payee_name: str
    amount: float
    currency: str = "USD"
    payment_type_preference: str = None  # Let agent decide if None
    purpose: str = None
    due_date: str = None
    is_recurring: bool = False
    recipient_country: str = "US"

@dataclass
class Account:
    account_id: str
    customer_name: str
    balance: float
    daily_ach_limit: float
    daily_wire_limit: float
    daily_rtp_limit: float
    monthly_limit: float
    monthly_used: float
    kyc_status: str
    aml_flagged: bool

# ============= Mock Database Functions =============

def get_account_details(account_id: str) -> dict:
    """Fetch account from 'database'"""
    # Mock data
    accounts = {
        "ACC001": {
            "account_id": "ACC001",
            "customer_name": "TechCorp Inc",
            "balance": 500000.00,
            "daily_ach_limit": 100000.00,
            "daily_wire_limit": 1000000.00,
            "daily_rtp_limit": 50000.00,
            "monthly_limit": 2000000.00,
            "monthly_used": 750000.00,
            "kyc_status": "verified",
            "aml_flagged": False,
        },
        "ACC002": {
            "account_id": "ACC002",
            "customer_name": "Global Vendors Ltd",
            "balance": 250000.00,
            "daily_ach_limit": 50000.00,
            "daily_wire_limit": 500000.00,
            "daily_rtp_limit": 25000.00,
            "monthly_limit": 1000000.00,
            "monthly_used": 400000.00,
            "kyc_status": "verified",
            "aml_flagged": False,
        }
    }
    return accounts.get(account_id, {})

def validate_payment_request(payer_account: str, payee_account: str, amount: float) -> dict:
    """Validate payment request format and basic checks"""
    issues = []
    
    if not payer_account or len(payer_account) < 3:
        issues.append("Invalid payer account")
    if amount <= 0:
        issues.append("Amount must be positive")
    if not payee_account or len(payee_account) < 3:
        issues.append("Invalid payee account")
    
    return {
        "valid": len(issues) == 0,
        "issues": issues,
        "validated_at": datetime.now().isoformat()
    }

def check_account_limits(account_id: str, amount: float, payment_type: str) -> dict:
    """Check if payment violates daily/monthly limits"""
    account = get_account_details(account_id)
    
    if not account:
        return {"status": "error", "message": f"Account {account_id} not found"}
    
    checks = {
        "balance_sufficient": account["balance"] >= amount,
        "daily_limit_available": amount <= account.get(f"daily_{payment_type}_limit", 0),
        "monthly_limit_available": (account["monthly_used"] + amount) <= account["monthly_limit"],
        "account_details": {
            "current_balance": account["balance"],
            "daily_limit_for_type": account.get(f"daily_{payment_type}_limit", 0),
            "monthly_remaining": account["monthly_limit"] - account["monthly_used"]
        }
    }
    
    all_pass = all([checks["balance_sufficient"], checks["daily_limit_available"], 
                    checks["monthly_limit_available"]])
    
    return {
        "status": "pass" if all_pass else "fail",
        "checks": checks,
        "timestamp": datetime.now().isoformat()
    }

def run_compliance_checks(payer_account: str, payee_name: str, amount: float, 
                          destination_country: str) -> dict:
    """Run AML, sanctions, KYC checks"""
    
    account = get_account_details(payer_account)
    
    # Mock compliance checks
    checks = {
        "kyc_verification": {
            "status": "pass",
            "kyc_level": account.get("kyc_status", "unknown"),
            "verified_at": "2024-01-15",
        },
        "aml_screening": {
            "status": "pass" if not account.get("aml_flagged") else "flagged",
            "flags": [] if not account.get("aml_flagged") else ["Previous suspicious activity"],
            "checked_against": "FinCEN database"
        },
        "sanctions_check": {
            "status": "pass",
            "checked_lists": ["OFAC SDN", "EU sanctions", "UN resolutions"],
            "match_found": False
        },
        "transaction_monitoring": {
            "status": "pass",
            "risk_score": 15,  # 0-100, higher = riskier
            "reason": "Standard transaction, consistent with customer profile"
        }
    }
    
    # Simulate sanction check for international
    if destination_country != "US" and destination_country in ["NK", "IR"]:
        checks["sanctions_check"]["status"] = "fail"
        checks["sanctions_check"]["match_found"] = True
    
    overall = all([
        checks["kyc_verification"]["status"] == "pass",
        checks["aml_screening"]["status"] == "pass",
        checks["sanctions_check"]["status"] == "pass",
    ])
    
    return {
        "overall_status": "pass" if overall else "fail",
        "checks": checks,
        "checked_at": datetime.now().isoformat(),
        "reviewer_action_required": not overall
    }

def analyze_fraud_risk(payer_account: str, amount: float, payee_name: str, 
                       frequency: int = 1) -> dict:
    """Query vector DB patterns - returns fraud risk score"""
    
    # Mock vector DB query
    # In reality: embed transaction, search Qdrant for similar transactions
    
    # Simulate fraud detection
    fraud_risk = {
        "risk_score": 12,  # 0-100
        "risk_level": "low",
        "anomalies": [],
        "similar_transactions": {
            "count": 8,
            "average_amount": amount * 0.95,
            "average_frequency": "monthly"
        },
        "recommendation": "auto_approve"
    }
    
    # Increase risk for unusual amounts
    if amount > 100000:
        fraud_risk["risk_score"] += 15
        fraud_risk["anomalies"].append("Large amount for this account")
    
    # Increase risk for new recipients
    if frequency < 2:
        fraud_risk["risk_score"] += 10
        fraud_risk["anomalies"].append("New recipient")
    
    if fraud_risk["risk_score"] > 50:
        fraud_risk["risk_level"] = "high"
        fraud_risk["recommendation"] = "escalate_to_manual"
    elif fraud_risk["risk_score"] > 30:
        fraud_risk["risk_level"] = "medium"
        fraud_risk["recommendation"] = "manager_approval"
    
    return {
        "fraud_analysis": fraud_risk,
        "analyzed_at": datetime.now().isoformat()
    }

def determine_optimal_payment_route(amount: float, payee_account: str, 
                                    destination_country: str, speed_requirement: str) -> dict:
    """Agent tool: Determine optimal payment route"""
    
    routes = []
    
    # ACH - domestic, standard speed, low cost
    if destination_country == "US" and amount <= 1000000:
        routes.append({
            "type": "ach",
            "timing": "1-2 business days",
            "cost": amount * 0.001,  # 0.1% fee
            "limits": "$25M standard",
            "suitability_score": 95 if speed_requirement in ["standard", "next_day"] else 50
        })
    
    # Wire - urgent, any amount
    if amount > 0:
        routes.append({
            "type": "wire",
            "timing": "same-day" if destination_country == "US" else "1-5 days (intl)",
            "cost": 25 if destination_country == "US" else 45,
            "limits": "unlimited",
            "suitability_score": 98 if speed_requirement == "urgent" else 70
        })
    
    # RTP - real-time, capped
    if amount <= 100000 and destination_country == "US":
        routes.append({
            "type": "rtp",
            "timing": "seconds (real-time)",
            "cost": amount * 0.0005,  # 0.05% fee
            "limits": "$100k per transaction",
            "suitability_score": 100 if speed_requirement == "immediate" else 80
        })
    
    # International - cross-border
    if destination_country != "US":
        routes.append({
            "type": "swift_wire",
            "timing": "1-5 business days",
            "cost": max(50, amount * 0.003),  # $50 minimum
            "limits": "unlimited",
            "suitability_score": 95
        })
    
    # Sort by suitability
    routes.sort(key=lambda x: x["suitability_score"], reverse=True)
    
    return {
        "recommended_route": routes[0] if routes else None,
        "alternative_routes": routes[1:] if len(routes) > 1 else [],
        "routing_analysis": {
            "amount": amount,
            "destination": destination_country,
            "speed_requirement": speed_requirement
        }
    }

def request_approval(amount: float, payment_type: str, approval_level: str = "manager") -> dict:
    """Request approval from appropriate authority"""
    
    # Mock approval logic
    approval_request_id = hashlib.md5(
        f"{amount}{payment_type}{datetime.now()}".encode()
    ).hexdigest()[:12]
    
    return {
        "approval_request_id": approval_request_id,
        "required_approval_level": approval_level,
        "required_approvers": 1 if amount < 50000 else (2 if amount < 500000 else 3),
        "timeout_minutes": 60,
        "escalation_email": f"{approval_level}@company.com",
        "status": "awaiting_approval",
        "created_at": datetime.now().isoformat()
    }

def execute_payment(payer_account: str, payee_account: str, payee_routing: str,
                   amount: float, payment_type: str, reference_id: str) -> dict:
    """Submit payment to network"""
    
    # Mock payment execution
    network_reference = f"{payment_type.upper()}-{datetime.now().strftime('%Y%m%d%H%M%S')}-{reference_id[:8]}"
    
    return {
        "status": "submitted",
        "payment_type": payment_type,
        "network_reference": network_reference,
        "amount": amount,
        "payer": payer_account,
        "payee": payee_account,
        "routing": payee_routing,
        "submitted_at": datetime.now().isoformat(),
        "estimated_settlement": (datetime.now() + timedelta(days=1)).date().isoformat()
    }

def query_payment_status(network_reference: str) -> dict:
    """Query status of submitted payment"""
    
    return {
        "network_reference": network_reference,
        "status": "processing",
        "last_updated": datetime.now().isoformat(),
        "expected_settlement": (datetime.now() + timedelta(days=1)).date().isoformat()
    }

# ============= Tool Definitions for Claude =============

TOOLS = [
    {
        "name": "validate_payment_request",
        "description": "Validate that a payment request has all required fields and proper format",
        "input_schema": {
            "type": "object",
            "properties": {
                "payer_account": {"type": "string", "description": "Source account ID"},
                "payee_account": {"type": "string", "description": "Destination account"},
                "amount": {"type": "number", "description": "Payment amount"},
                "payee_name": {"type": "string", "description": "Payee name"}
            },
            "required": ["payer_account", "payee_account", "amount"]
        }
    },
    {
        "name": "check_account_limits",
        "description": "Check if payment violates account limits (daily, monthly, balance)",
        "input_schema": {
            "type": "object",
            "properties": {
                "account_id": {"type": "string"},
                "amount": {"type": "number"},
                "payment_type": {"type": "string", "enum": ["ach", "wire", "rtp"]}
            },
            "required": ["account_id", "amount", "payment_type"]
        }
    },
    {
        "name": "run_compliance_checks",
        "description": "Run KYC, AML, and sanctions screening",
        "input_schema": {
            "type": "object",
            "properties": {
                "payer_account": {"type": "string"},
                "payee_name": {"type": "string"},
                "amount": {"type": "number"},
                "destination_country": {"type": "string"}
            },
            "required": ["payer_account", "payee_name", "amount", "destination_country"]
        }
    },
    {
        "name": "analyze_fraud_risk",
        "description": "Analyze fraud risk using historical patterns (Qdrant vector DB)",
        "input_schema": {
            "type": "object",
            "properties": {
                "payer_account": {"type": "string"},
                "amount": {"type": "number"},
                "payee_name": {"type": "string"},
                "frequency": {"type": "integer", "description": "Times paid to this recipient before"}
            },
            "required": ["payer_account", "amount", "payee_name"]
        }
    },
    {
        "name": "determine_optimal_payment_route",
        "description": "Determine best payment network (ACH, Wire, RTP, International)",
        "input_schema": {
            "type": "object",
            "properties": {
                "amount": {"type": "number"},
                "payee_account": {"type": "string"},
                "destination_country": {"type": "string"},
                "speed_requirement": {"type": "string", "enum": ["immediate", "urgent", "standard", "next_day"]}
            },
            "required": ["amount", "destination_country", "speed_requirement"]
        }
    },
    {
        "name": "request_approval",
        "description": "Request approval for payment based on amount and type",
        "input_schema": {
            "type": "object",
            "properties": {
                "amount": {"type": "number"},
                "payment_type": {"type": "string"},
                "approval_level": {"type": "string", "enum": ["manager", "director", "vp"]}
            },
            "required": ["amount", "payment_type"]
        }
    },
    {
        "name": "execute_payment",
        "description": "Submit payment to payment network for processing",
        "input_schema": {
            "type": "object",
            "properties": {
                "payer_account": {"type": "string"},
                "payee_account": {"type": "string"},
                "payee_routing": {"type": "string"},
                "amount": {"type": "number"},
                "payment_type": {"type": "string"},
                "reference_id": {"type": "string"}
            },
            "required": ["payer_account", "payee_account", "payee_routing", "amount", "payment_type", "reference_id"]
        }
    },
    {
        "name": "query_payment_status",
        "description": "Query the status of a submitted payment",
        "input_schema": {
            "type": "object",
            "properties": {
                "network_reference": {"type": "string"}
            },
            "required": ["network_reference"]
        }
    }
]

# ============= Tool Execution =============

def execute_tool(tool_name: str, tool_input: dict) -> str:
    """Execute a tool and return result as JSON string"""
    
    if tool_name == "validate_payment_request":
        result = validate_payment_request(**tool_input)
    elif tool_name == "check_account_limits":
        result = check_account_limits(**tool_input)
    elif tool_name == "run_compliance_checks":
        result = run_compliance_checks(**tool_input)
    elif tool_name == "analyze_fraud_risk":
        result = analyze_fraud_risk(**tool_input)
    elif tool_name == "determine_optimal_payment_route":
        result = determine_optimal_payment_route(**tool_input)
    elif tool_name == "request_approval":
        result = request_approval(**tool_input)
    elif tool_name == "execute_payment":
        result = execute_payment(**tool_input)
    elif tool_name == "query_payment_status":
        result = query_payment_status(**tool_input)
    else:
        result = {"error": f"Unknown tool: {tool_name}"}
    
    return json.dumps(result)

# ============= Main Agent Loop =============

def process_payment_request(payment_request: PaymentRequest) -> dict:
    """
    Main agent loop: Process payment request through autonomous agent
    """
    
    print(f"\n{'='*70}")
    print(f"Processing Payment Request")
    print(f"{'='*70}")
    print(f"Payer: {payment_request.payer_account}")
    print(f"Payee: {payment_request.payee_name} ({payment_request.payee_account})")
    print(f"Amount: ${payment_request.amount:,.2f} {payment_request.currency}")
    print(f"{'='*70}\n")
    
    # System prompt for the agent
    system_prompt = """You are an autonomous B2B payment processing agent. Your job is to:

1. Validate the payment request
2. Check account limits and balance
3. Run compliance checks (AML, sanctions, KYC)
4. Analyze fraud risk
5. Determine the optimal payment route
6. Request approval if needed
7. Execute the payment
8. Report the final status

Use the available tools to make decisions. If any check fails, explain the issue and suggest alternatives.
Always prioritize compliance and security over speed.

After using tools, provide a clear summary of your decision and the next steps."""

    user_message = f"""Process this payment request:

Payer Account: {payment_request.payer_account}
Payee Name: {payment_request.payee_name}
Payee Account: {payment_request.payee_account}
Payee Routing: {payment_request.payee_routing}
Amount: ${payment_request.amount:,.2f} {payment_request.currency}
Destination Country: {payment_request.recipient_country}
Purpose: {payment_request.purpose or 'Not specified'}
Speed Requirement: {payment_request.payment_type_preference or 'Standard'}

Make routing and approval decisions autonomously. Execute the payment if all checks pass."""

    messages = [{"role": "user", "content": user_message}]
    
    # Agentic loop
    iteration = 0
    max_iterations = 10
    final_result = None
    
    while iteration < max_iterations:
        iteration += 1
        print(f"\n--- Agent Iteration {iteration} ---\n")
        
        # Call Claude with tools
        response = client.messages.create(
            model="claude-opus-4-20250805",
            max_tokens=4096,
            system=system_prompt,
            tools=TOOLS,
            messages=messages
        )
        
        print(f"Stop Reason: {response.stop_reason}")
        
        # Process response content
        tool_calls_made = False
        for block in response.content:
            if hasattr(block, 'text'):
                print(f"\nAgent: {block.text[:500]}...")  # Print first 500 chars
            elif block.type == "tool_use":
                tool_calls_made = True
                print(f"\n→ Calling tool: {block.name}")
                print(f"  Input: {json.dumps(block.input, indent=2)}")
                
                # Execute tool
                tool_result = execute_tool(block.name, block.input)
                result_obj = json.loads(tool_result)
                print(f"  Result: {json.dumps(result_obj, indent=2)[:300]}...")
                
                # Add to messages for next iteration
                messages.append({"role": "assistant", "content": response.content})
                messages.append({
                    "role": "user",
                    "content": [
                        {
                            "type": "tool_result",
                            "tool_use_id": block.id,
                            "content": tool_result
                        }
                    ]
                })
        
        # If no tool calls, agent is done
        if response.stop_reason == "end_turn" and not tool_calls_made:
            print("\n✓ Agent completed processing")
            # Extract final message
            for block in response.content:
                if hasattr(block, 'text'):
                    final_result = block.text
            break
        
        # If max iterations exceeded
        if iteration >= max_iterations:
            final_result = "Max iterations reached - manual review required"
            break
    
    return {
        "payment_request": {
            "payer": payment_request.payer_account,
            "payee": payment_request.payee_name,
            "amount": payment_request.amount,
            "currency": payment_request.currency
        },
        "agent_decision": final_result,
        "iterations": iteration,
        "processed_at": datetime.now().isoformat()
    }

# ============= Example Usage =============

if __name__ == "__main__":
    # Example 1: Domestic ACH payment
    payment1 = PaymentRequest(
        payer_account="ACC001",
        payee_account="EXT123",
        payee_routing="021000021",
        payee_name="Supplier ABC Corp",
        amount=25000.00,
        purpose="Invoice #INV-2024-001",
        payment_type_preference="standard",
        recipient_country="US"
    )
    
    result1 = process_payment_request(payment1)
    print(f"\n\nFinal Result: {json.dumps(result1, indent=2)}")
    
    # Example 2: International wire
    payment2 = PaymentRequest(
        payer_account="ACC001",
        payee_account="EXT456",
        payee_routing="DEUTDE",
        payee_name="European Vendor GmbH",
        amount=50000.00,
        currency="EUR",
        purpose="Quarterly payment",
        payment_type_preference="urgent",
        recipient_country="DE"
    )
    
    result2 = process_payment_request(payment2)
    print(f"\n\nFinal Result: {json.dumps(result2, indent=2)}")
