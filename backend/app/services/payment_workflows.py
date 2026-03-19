"""
B2B Payment Processing System - Database Schemas and Core Workflows
This file contains DynamoDB table definitions, data models, and workflow orchestration
"""

# ============= DynamoDB Table Definitions =============

DYNAMODB_TABLES = {
    "Accounts": {
        "TableName": "b2b-payment-accounts",
        "KeySchema": [
            {"AttributeName": "account_id", "KeyType": "HASH"}
        ],
        "AttributeDefinitions": [
            {"AttributeName": "account_id", "AttributeType": "S"},
            {"AttributeName": "customer_id", "AttributeType": "S"},
            {"AttributeName": "created_at", "AttributeType": "N"}
        ],
        "GlobalSecondaryIndexes": [
            {
                "IndexName": "customer_id-index",
                "KeySchema": [
                    {"AttributeName": "customer_id", "KeyType": "HASH"},
                    {"AttributeName": "created_at", "KeyType": "RANGE"}
                ],
                "Projection": {"ProjectionType": "ALL"},
                "ProvisionedThroughput": {
                    "ReadCapacityUnits": 5,
                    "WriteCapacityUnits": 5
                }
            }
        ],
        "BillingMode": "PAY_PER_REQUEST",
        "StreamSpecification": {
            "StreamViewType": "NEW_AND_OLD_IMAGES"
        }
    },
    
    "Transactions": {
        "TableName": "b2b-payment-transactions",
        "KeySchema": [
            {"AttributeName": "transaction_id", "KeyType": "HASH"},
            {"AttributeName": "created_at", "KeyType": "RANGE"}
        ],
        "AttributeDefinitions": [
            {"AttributeName": "transaction_id", "AttributeType": "S"},
            {"AttributeName": "created_at", "AttributeType": "N"},
            {"AttributeName": "payer_account_id", "AttributeType": "S"},
            {"AttributeName": "status", "AttributeType": "S"}
        ],
        "GlobalSecondaryIndexes": [
            {
                "IndexName": "payer_account_index",
                "KeySchema": [
                    {"AttributeName": "payer_account_id", "KeyType": "HASH"},
                    {"AttributeName": "created_at", "KeyType": "RANGE"}
                ],
                "Projection": {"ProjectionType": "ALL"},
                "ProvisionedThroughput": {
                    "ReadCapacityUnits": 10,
                    "WriteCapacityUnits": 10
                }
            },
            {
                "IndexName": "status_index",
                "KeySchema": [
                    {"AttributeName": "status", "KeyType": "HASH"},
                    {"AttributeName": "created_at", "KeyType": "RANGE"}
                ],
                "Projection": {"ProjectionType": "ALL"},
                "ProvisionedThroughput": {
                    "ReadCapacityUnits": 10,
                    "WriteCapacityUnits": 10
                }
            }
        ],
        "BillingMode": "PAY_PER_REQUEST",
        "StreamSpecification": {
            "StreamViewType": "NEW_AND_OLD_IMAGES"
        }
    },
    
    "ComplianceChecks": {
        "TableName": "b2b-payment-compliance",
        "KeySchema": [
            {"AttributeName": "check_id", "KeyType": "HASH"},
            {"AttributeName": "checked_at", "KeyType": "RANGE"}
        ],
        "AttributeDefinitions": [
            {"AttributeName": "check_id", "AttributeType": "S"},
            {"AttributeName": "checked_at", "AttributeType": "N"},
            {"AttributeName": "transaction_id", "AttributeType": "S"}
        ],
        "GlobalSecondaryIndexes": [
            {
                "IndexName": "transaction_id_index",
                "KeySchema": [
                    {"AttributeName": "transaction_id", "KeyType": "HASH"},
                    {"AttributeName": "checked_at", "KeyType": "RANGE"}
                ],
                "Projection": {"ProjectionType": "ALL"},
                "ProvisionedThroughput": {
                    "ReadCapacityUnits": 5,
                    "WriteCapacityUnits": 5
                }
            }
        ],
        "BillingMode": "PAY_PER_REQUEST"
    },
    
    "ApprovalRules": {
        "TableName": "b2b-payment-approval-rules",
        "KeySchema": [
            {"AttributeName": "rule_id", "KeyType": "HASH"}
        ],
        "AttributeDefinitions": [
            {"AttributeName": "rule_id", "AttributeType": "S"},
            {"AttributeName": "payment_type", "AttributeType": "S"}
        ],
        "GlobalSecondaryIndexes": [
            {
                "IndexName": "payment_type_index",
                "KeySchema": [
                    {"AttributeName": "payment_type", "KeyType": "HASH"}
                ],
                "Projection": {"ProjectionType": "ALL"},
                "ProvisionedThroughput": {
                    "ReadCapacityUnits": 5,
                    "WriteCapacityUnits": 5
                }
            }
        ],
        "BillingMode": "PAY_PER_REQUEST"
    },
    
    "SettlementRecords": {
        "TableName": "b2b-payment-settlements",
        "KeySchema": [
            {"AttributeName": "settlement_id", "KeyType": "HASH"},
            {"AttributeName": "settlement_date", "KeyType": "RANGE"}
        ],
        "AttributeDefinitions": [
            {"AttributeName": "settlement_id", "AttributeType": "S"},
            {"AttributeName": "settlement_date", "AttributeType": "N"},
            {"AttributeName": "payment_network", "AttributeType": "S"}
        ],
        "GlobalSecondaryIndexes": [
            {
                "IndexName": "network_date_index",
                "KeySchema": [
                    {"AttributeName": "payment_network", "KeyType": "HASH"},
                    {"AttributeName": "settlement_date", "KeyType": "RANGE"}
                ],
                "Projection": {"ProjectionType": "ALL"},
                "ProvisionedThroughput": {
                    "ReadCapacityUnits": 5,
                    "WriteCapacityUnits": 5
                }
            }
        ],
        "BillingMode": "PAY_PER_REQUEST"
    },
    
    "PaymentTemplates": {
        "TableName": "b2b-payment-templates",
        "KeySchema": [
            {"AttributeName": "template_id", "KeyType": "HASH"},
            {"AttributeName": "account_id", "KeyType": "RANGE"}
        ],
        "AttributeDefinitions": [
            {"AttributeName": "template_id", "AttributeType": "S"},
            {"AttributeName": "account_id", "AttributeType": "S"}
        ],
        "BillingMode": "PAY_PER_REQUEST"
    }
}

# ============= Data Models (Pydantic-style) =============

class Account:
    """Account entity"""
    def __init__(self, **kwargs):
        self.account_id = kwargs.get("account_id")
        self.customer_id = kwargs.get("customer_id")
        self.account_type = kwargs.get("account_type")  # "checking", "treasury", "sweep"
        self.bank_routing_number = kwargs.get("bank_routing_number")
        self.account_number = kwargs.get("account_number")  # Encrypted
        self.account_nickname = kwargs.get("account_nickname")
        
        # Balance & Limits
        self.balance = kwargs.get("balance", 0.0)
        self.available_balance = kwargs.get("available_balance", 0.0)
        self.daily_ach_limit = kwargs.get("daily_ach_limit", 100000.0)
        self.daily_wire_limit = kwargs.get("daily_wire_limit", 1000000.0)
        self.daily_rtp_limit = kwargs.get("daily_rtp_limit", 50000.0)
        self.monthly_limit = kwargs.get("monthly_limit", 2000000.0)
        self.monthly_used = kwargs.get("monthly_used", 0.0)
        self.daily_ach_used = kwargs.get("daily_ach_used", 0.0)
        self.daily_wire_used = kwargs.get("daily_wire_used", 0.0)
        
        # Compliance
        self.kyc_status = kwargs.get("kyc_status")  # "verified", "pending", "failed"
        self.kyc_verified_date = kwargs.get("kyc_verified_date")
        self.aml_flagged = kwargs.get("aml_flagged", False)
        self.aml_review_date = kwargs.get("aml_review_date")
        self.sanctions_screened = kwargs.get("sanctions_screened", False)
        
        # Metadata
        self.status = kwargs.get("status", "active")  # "active", "suspended", "closed"
        self.created_at = kwargs.get("created_at")
        self.updated_at = kwargs.get("updated_at")


class Transaction:
    """Transaction entity"""
    def __init__(self, **kwargs):
        self.transaction_id = kwargs.get("transaction_id")
        self.payer_account_id = kwargs.get("payer_account_id")
        self.payee_account_id = kwargs.get("payee_account_id")
        self.payee_name = kwargs.get("payee_name")
        self.payee_routing = kwargs.get("payee_routing")
        self.payee_address = kwargs.get("payee_address")
        
        # Payment Details
        self.amount = kwargs.get("amount")
        self.currency = kwargs.get("currency", "USD")
        self.payment_type = kwargs.get("payment_type")  # ach, wire, rtp, intl, card, bill_pay
        self.purpose = kwargs.get("purpose")
        self.invoice_numbers = kwargs.get("invoice_numbers", [])
        
        # Status
        self.status = kwargs.get("status", "pending")
        # Statuses: pending → validated → compliance_check → fraud_analysis → 
        #           awaiting_approval → approved → processing → settled → completed
        #           OR → rejected/failed
        
        self.approval_status = kwargs.get("approval_status", "pending")
        self.approved_by = kwargs.get("approved_by")
        self.approval_timestamp = kwargs.get("approval_timestamp")
        self.approval_notes = kwargs.get("approval_notes")
        
        # Network Info
        self.network_reference = kwargs.get("network_reference")
        self.payment_network = kwargs.get("payment_network")  # ach_network, fedwire, fednow, swift
        self.settlement_date = kwargs.get("settlement_date")
        self.effective_date = kwargs.get("effective_date")
        
        # Failure Handling
        self.failure_reason = kwargs.get("failure_reason")
        self.retry_count = kwargs.get("retry_count", 0)
        self.last_retry_at = kwargs.get("last_retry_at")
        
        # Metadata
        self.created_at = kwargs.get("created_at")
        self.updated_at = kwargs.get("updated_at")
        self.created_by = kwargs.get("created_by")


class ComplianceCheck:
    """Compliance check result"""
    def __init__(self, **kwargs):
        self.check_id = kwargs.get("check_id")
        self.transaction_id = kwargs.get("transaction_id")
        
        # KYC
        self.kyc_status = kwargs.get("kyc_status")  # pass, fail, pending
        self.kyc_level = kwargs.get("kyc_level")  # basic, standard, enhanced
        self.kyc_verified_date = kwargs.get("kyc_verified_date")
        
        # AML
        self.aml_status = kwargs.get("aml_status")  # pass, flagged, blocked
        self.aml_flags = kwargs.get("aml_flags", [])
        self.aml_risk_score = kwargs.get("aml_risk_score")
        
        # Sanctions
        self.sanctions_status = kwargs.get("sanctions_status")  # pass, flagged, blocked
        self.sanctions_lists_checked = kwargs.get("sanctions_lists_checked", [
            "OFAC_SDN", "OFAC_NS_ISG", "OFAC_E_O", "EU_Consolidated", "UN_Consolidated"
        ])
        self.sanctions_matches = kwargs.get("sanctions_matches", [])
        
        # Velocity
        self.velocity_check_status = kwargs.get("velocity_check_status")  # pass, warning, fail
        self.daily_transaction_count = kwargs.get("daily_transaction_count")
        self.monthly_transaction_amount = kwargs.get("monthly_transaction_amount")
        
        # Overall
        self.overall_status = kwargs.get("overall_status")  # pass, fail, escalate
        self.reviewer_action_required = kwargs.get("reviewer_action_required", False)
        
        self.checked_at = kwargs.get("checked_at")


class ApprovalRule:
    """Approval rule definition"""
    def __init__(self, **kwargs):
        self.rule_id = kwargs.get("rule_id")
        self.payment_type = kwargs.get("payment_type")  # ach, wire, rtp, all
        self.min_amount = kwargs.get("min_amount", 0)
        self.max_amount = kwargs.get("max_amount", float('inf'))
        
        self.auto_approve = kwargs.get("auto_approve", False)
        self.requires_approvers = kwargs.get("requires_approvers", 1)
        self.approver_roles = kwargs.get("approver_roles", [])
        self.bypass_roles = kwargs.get("bypass_roles", [])  # Can bypass approval
        
        self.timeout_minutes = kwargs.get("timeout_minutes", 60)
        self.escalation_groups = kwargs.get("escalation_groups", [])
        
        self.compliance_required = kwargs.get("compliance_required", True)
        self.fraud_score_threshold = kwargs.get("fraud_score_threshold", 50)
        
        self.created_at = kwargs.get("created_at")
        self.updated_at = kwargs.get("updated_at")


class Settlement:
    """Settlement record"""
    def __init__(self, **kwargs):
        self.settlement_id = kwargs.get("settlement_id")
        self.settlement_date = kwargs.get("settlement_date")
        self.payment_network = kwargs.get("payment_network")  # ach_network, fedwire, fednow, swift
        
        self.transaction_ids = kwargs.get("transaction_ids", [])
        self.transaction_count = kwargs.get("transaction_count")
        self.total_amount = kwargs.get("total_amount")
        self.currency = kwargs.get("currency", "USD")
        
        self.status = kwargs.get("status")  # pending, submitted, confirmed, reconciled, failed
        self.submitted_at = kwargs.get("submitted_at")
        self.confirmed_at = kwargs.get("confirmed_at")
        self.bank_statement_reference = kwargs.get("bank_statement_reference")
        
        self.reconciliation_status = kwargs.get("reconciliation_status")  # pending, matched, variance
        self.variance_details = kwargs.get("variance_details")  # If reconciliation issues
        
        self.created_at = kwargs.get("created_at")
        self.updated_at = kwargs.get("updated_at")


# ============= Payment Workflow Definitions (Temporal Workflows) =============

"""
Using Temporal.io for workflow orchestration:

@dataclass
class PaymentWorkflowInput:
    payment_request: PaymentRequest
    approval_rules: List[ApprovalRule]
    compliance_config: dict


class PaymentProcessingWorkflow:
    '''
    Temporal workflow for processing a single payment through all stages
    '''
    
    @workflow.run
    async def process_payment(self, input: PaymentWorkflowInput) -> PaymentResult:
        # Stage 1: Validation
        validated = await workflow.execute_activity(
            validate_payment,
            input.payment_request
        )
        if not validated['valid']:
            return PaymentResult(status='rejected', reason=validated['issues'])
        
        # Stage 2: Account Limits
        limits_ok = await workflow.execute_activity(
            check_account_limits,
            input.payment_request
        )
        if not limits_ok['pass']:
            return PaymentResult(status='rejected', reason='Limit exceeded')
        
        # Stage 3: Compliance
        compliance = await workflow.execute_activity(
            run_compliance_checks,
            input.payment_request
        )
        if compliance['overall_status'] == 'fail':
            return PaymentResult(status='blocked', reason='Compliance failure')
        
        # Stage 4: Fraud Analysis
        fraud = await workflow.execute_activity(
            analyze_fraud_risk,
            input.payment_request
        )
        if fraud['risk_level'] == 'high':
            # Escalate to manual review
            pass
        
        # Stage 5: Route Selection
        route = await workflow.execute_activity(
            determine_payment_route,
            input.payment_request
        )
        
        # Stage 6: Approval (if needed)
        approval_rule = next(
            (r for r in input.approval_rules if r.payment_type == route['type']),
            None
        )
        
        if approval_rule and not approval_rule.auto_approve:
            approval = await workflow.execute_activity(
                request_approval,
                ApprovalRequest(
                    amount=input.payment_request.amount,
                    payment_type=route['type'],
                    approver_roles=approval_rule.approver_roles,
                    timeout=approval_rule.timeout_minutes
                )
            )
            if approval['status'] != 'approved':
                return PaymentResult(status='rejected', reason='Approval denied')
        
        # Stage 7: Execute
        execution = await workflow.execute_activity(
            execute_payment_to_network,
            input.payment_request,
            route
        )
        
        # Stage 8: Monitor & Settle (runs in background)
        settlement_handle = workflow.start_child_workflow(
            SettlementMonitoringWorkflow,
            SettlementInput(
                transaction_id=execution['transaction_id'],
                expected_settlement_date=execution['settlement_date']
            )
        )
        
        return PaymentResult(
            status='processing',
            transaction_id=execution['transaction_id'],
            network_reference=execution['network_reference'],
            expected_settlement=execution['settlement_date']
        )


class RecurringPaymentWorkflow:
    '''
    Temporal workflow for handling recurring/scheduled payments
    '''
    
    @workflow.run
    async def process_recurring_payment(self, template: PaymentTemplate) -> None:
        
        # Schedule payment executions
        while True:
            # Calculate next execution date
            next_execution = calculate_next_execution(template.schedule)
            
            # Wait until execution time
            await workflow.sleep(until=next_execution)
            
            # Create payment request from template
            payment_request = create_payment_from_template(template)
            
            # Execute using main payment workflow
            result = await workflow.execute_child_workflow(
                PaymentProcessingWorkflow,
                PaymentWorkflowInput(
                    payment_request=payment_request,
                    approval_rules=template.approval_rules
                )
            )
            
            # Log result
            await workflow.execute_activity(
                log_recurring_payment_result,
                template.template_id,
                result
            )


class SettlementMonitoringWorkflow:
    '''
    Background workflow to monitor settlement and reconcile
    '''
    
    @workflow.run
    async def monitor_settlement(self, input: SettlementInput) -> None:
        
        # Poll for settlement status
        max_retries = 10
        retry_delay = 60  # seconds
        
        for attempt in range(max_retries):
            status = await workflow.execute_activity(
                query_settlement_status,
                input.transaction_id
            )
            
            if status['settled']:
                # Reconcile
                await workflow.execute_activity(
                    reconcile_transaction,
                    input.transaction_id,
                    status
                )
                return
            
            if attempt < max_retries - 1:
                await workflow.sleep(retry_delay)
        
        # Failed to settle - escalate
        await workflow.execute_activity(
            escalate_settlement_failure,
            input.transaction_id
        )
"""

# ============= Approval Workflow Logic =============

class ApprovalWorkflow:
    """
    Handles approval routing and tracking
    """
    
    @staticmethod
    def determine_approval_level(amount: float, payment_type: str, approval_rules: list) -> dict:
        """
        Determine who needs to approve based on amount and type
        """
        applicable_rule = next(
            (r for r in approval_rules 
             if (r.payment_type == "all" or r.payment_type == payment_type) and
                r.min_amount <= amount <= r.max_amount),
            None
        )
        
        if not applicable_rule:
            return {
                "required": False,
                "reason": "No approval rule matched"
            }
        
        if applicable_rule.auto_approve:
            return {
                "required": False,
                "reason": "Auto-approval enabled for this rule"
            }
        
        return {
            "required": True,
            "approver_roles": applicable_rule.approver_roles,
            "requires_approvers": applicable_rule.requires_approvers,
            "timeout_minutes": applicable_rule.timeout_minutes,
            "escalation_groups": applicable_rule.escalation_groups,
            "rule_id": applicable_rule.rule_id
        }
    
    @staticmethod
    def escalate_approval(approval_request_id: str, current_level: str, 
                         escalation_groups: list) -> dict:
        """
        Escalate approval to next level if timeout exceeded
        """
        escalation_group = next(
            (g for g in escalation_groups if g['current_level'] == current_level),
            None
        )
        
        return {
            "escalation_to": escalation_group['next_level'] if escalation_group else "executive",
            "escalation_timestamp": "now",
            "notification_sent": True,
            "requires_immediate_review": True
        }


# ============= Reconciliation Logic =============

class ReconciliationEngine:
    """
    Handles settlement reconciliation with bank statements
    """
    
    @staticmethod
    def reconcile_daily_settlements(settlement_records: list, bank_statement: dict) -> dict:
        """
        Match submitted settlements with actual bank statement
        """
        reconciliation_results = {
            "matched": [],
            "unmatched": [],
            "variances": [],
            "reconciliation_complete": False
        }
        
        for settlement in settlement_records:
            bank_match = next(
                (b for b in bank_statement['transactions'] 
                 if b['amount'] == settlement['total_amount'] and
                    abs((b['date'] - settlement['settlement_date']).days) <= 1),
                None
            )
            
            if bank_match:
                reconciliation_results["matched"].append({
                    "settlement_id": settlement['settlement_id'],
                    "bank_reference": bank_match['reference'],
                    "matched_at": "now"
                })
            else:
                reconciliation_results["unmatched"].append({
                    "settlement_id": settlement['settlement_id'],
                    "reason": "Not found in bank statement"
                })
        
        # Mark complete only if all matched or escalated
        reconciliation_results["reconciliation_complete"] = (
            len(reconciliation_results["unmatched"]) == 0
        )
        
        return reconciliation_results


# ============= Error Recovery Strategies =============

class ErrorRecoveryStrategy:
    """
    Handles failed payments and recovery
    """
    
    @staticmethod
    def handle_payment_failure(transaction: Transaction, failure_reason: str) -> dict:
        """
        Determine recovery action for failed payment
        """
        retry_count = transaction.retry_count
        max_retries = 3
        
        if failure_reason == "insufficient_funds":
            return {
                "action": "hold_and_notify",
                "notification_type": "customer_alert",
                "message": "Payment failed due to insufficient funds",
                "next_action": "customer_to_add_funds"
            }
        
        elif failure_reason == "network_timeout":
            if retry_count < max_retries:
                return {
                    "action": "retry",
                    "retry_attempt": retry_count + 1,
                    "retry_delay_minutes": 5 * (2 ** retry_count),  # Exponential backoff
                    "max_retries": max_retries
                }
            else:
                return {
                    "action": "escalate",
                    "escalation_reason": "Max retries exceeded",
                    "manual_review_required": True
                }
        
        elif failure_reason == "compliance_blocked":
            return {
                "action": "hold_and_escalate",
                "escalation_to": "compliance_team",
                "requires_review": True,
                "customer_notification": "Payment held for compliance review"
            }
        
        else:
            return {
                "action": "manual_review",
                "escalation_to": "operations_team",
                "requires_investigation": True
            }


print("✓ Database schemas and workflow definitions loaded successfully")
