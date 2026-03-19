"""
app/services/settlement_service.py
Payment settlement and processing service
Handles moving payments from PROCESSING → SETTLED/FAILED
"""

from sqlalchemy.orm import Session
from datetime import datetime, timedelta
from typing import Dict, Optional, Tuple
import logging
import uuid
import random

from app.db.models import Payment, PaymentStatus, PaymentType, PaymentStatusHistory, Account
from app.db.crud import PaymentCRUD
from app.services.ach_processor import ACHProcessor
from app.integrations.wire_gateway import WireGateway

logger = logging.getLogger(__name__)

# ============= SETTLEMENT SERVICE =============

class SettlementService:
    """Business logic for payment settlement and processing"""

    @staticmethod
    def process_payment(
        db: Session,
        tenant_id: str,
        transaction_id: str
    ) -> Tuple[bool, str]:
        """
        Process a payment that's ready for settlement (PROCESSING status)

        Moves payment through settlement workflow:
        PROCESSING → COMPLIANCE_CHECK → FRAUD_ANALYSIS → SETTLED/FAILED

        Returns: (success, message)
        """
        try:
            payment = PaymentCRUD.get_by_id(db, tenant_id, transaction_id)

            if not payment:
                return False, f"Payment not found: {transaction_id}"

            if payment.status != PaymentStatus.PROCESSING:
                return False, f"Payment must be in PROCESSING status. Current: {payment.status.value}"

            logger.info(f"Starting settlement for payment {transaction_id}")

            # Step 1: Run final compliance check
            compliance_passed = SettlementService._run_compliance_check(db, payment)

            if not compliance_passed:
                logger.warning(f"Compliance check failed for payment {transaction_id}")
                return SettlementService._fail_payment(
                    db, payment, "Compliance check failed during settlement"
                )

            # Step 2: Run fraud analysis
            fraud_analysis_passed = SettlementService._run_fraud_analysis(db, payment)

            if not fraud_analysis_passed:
                logger.warning(f"Fraud analysis failed for payment {transaction_id}")
                return SettlementService._fail_payment(
                    db, payment, "Fraud analysis failed during settlement"
                )

            # Step 3: Submit to payment network
            submission_success, network_ref = SettlementService._submit_to_network(
                db, payment
            )

            if not submission_success:
                logger.warning(f"Network submission failed for payment {transaction_id}")
                return SettlementService._fail_payment(
                    db, payment, f"Failed to submit to {payment.payment_type.value} network"
                )

            # Step 4: Mark as settled
            payment.status = PaymentStatus.SETTLED
            payment.network_reference = network_ref
            payment.settlement_date = datetime.utcnow()

            # Create status history
            status_history = PaymentStatusHistory(
                history_id=f"hist_{uuid.uuid4().hex[:12]}",
                transaction_id=transaction_id,
                tenant_id=tenant_id,
                previous_status=PaymentStatus.PROCESSING,
                new_status=PaymentStatus.SETTLED,
                reason="Payment settled successfully",
                changed_by=None,  # System operation, no specific user
                notes=f"Funds transferred via {payment.payment_type.value}. Reference: {network_ref}"
            )
            db.add(status_history)

            # Update account balance
            if payment.account:
                payment.account.balance -= payment.amount
                payment.account.available_balance -= payment.amount

            db.commit()

            logger.info(
                f"Payment settled successfully: {transaction_id}. "
                f"Amount: ${payment.amount}, Network: {payment.payment_type.value}"
            )

            return True, f"Payment settled successfully. Reference: {network_ref}"

        except Exception as e:
            logger.error(f"Error processing payment {transaction_id}: {e}")
            db.rollback()
            return False, f"Error during settlement: {str(e)}"

    @staticmethod
    def _run_compliance_check(db: Session, payment: Payment) -> bool:
        """
        Run final compliance check before settlement

        Checks:
        - Payee not on sanctions list
        - No suspicious patterns
        - All required documentation present
        """
        try:
            logger.info(f"Running compliance check for {payment.transaction_id}")

            # TODO: Integrate with actual compliance service (AML, sanctions lists, etc.)
            # For now, simulate a compliance check

            # In real implementation:
            # - Check OFAC sanctions list
            # - Check FinCEN lists
            # - Verify beneficial ownership if needed
            # - Check transaction patterns

            # Simulated: 95% pass rate
            import random
            passed = random.random() > 0.05

            if passed:
                payment.compliance_status = "passed"
                logger.info(f"Compliance check passed for {payment.transaction_id}")
            else:
                payment.compliance_status = "failed"
                logger.warning(f"Compliance check FAILED for {payment.transaction_id}")

            return passed

        except Exception as e:
            logger.error(f"Error running compliance check: {e}")
            return False

    @staticmethod
    def _run_fraud_analysis(db: Session, payment: Payment) -> bool:
        """
        Run fraud analysis before settlement

        Analyzes:
        - Transaction amount vs historical patterns
        - Velocity (number of transactions in time window)
        - Recipient risk profile
        - Network risk factors
        """
        try:
            logger.info(f"Running fraud analysis for {payment.transaction_id}")

            # TODO: Integrate with actual fraud detection service

            # In real implementation:
            # - Calculate fraud score (0-100)
            # - Check against velocity limits
            # - Analyze recipient behavior
            # - Check for known fraud patterns

            fraud_score = payment.fraud_score or 0

            # If fraud score > 70, fail the payment
            if fraud_score > 70:
                payment.risk_level = "high"
                logger.warning(f"High fraud score for {payment.transaction_id}: {fraud_score}")
                return False

            payment.risk_level = "low" if fraud_score < 30 else "medium"
            logger.info(f"Fraud analysis passed for {payment.transaction_id}. Score: {fraud_score}")

            return True

        except Exception as e:
            logger.error(f"Error running fraud analysis: {e}")
            return False

    @staticmethod
    def _submit_to_network(db: Session, payment: Payment) -> Tuple[bool, Optional[str]]:
        """
        Submit payment to appropriate network

        Routes payment based on type:
        - ACH → Federal Reserve ACH network
        - Wire → Fedwire or SWIFT
        - RTP → FedNow instant payment network
        - Card → Card network (Visa, Mastercard)
        """
        try:
            logger.info(f"Submitting payment to network: {payment.payment_type.value}")

            network_ref = None
            success = False

            if payment.payment_type == PaymentType.ACH:
                success, network_ref = SettlementService._submit_ach(payment)

            elif payment.payment_type == PaymentType.WIRE:
                success, network_ref = SettlementService._submit_wire(payment)

            elif payment.payment_type == PaymentType.RTP:
                success, network_ref = SettlementService._submit_rtp(payment)

            elif payment.payment_type == PaymentType.SWIFT:
                success, network_ref = SettlementService._submit_swift(payment)

            else:
                logger.warning(f"Unsupported payment type: {payment.payment_type}")
                return False, None

            if success:
                logger.info(
                    f"Payment submitted to {payment.payment_type.value} network. "
                    f"Reference: {network_ref}"
                )
            else:
                logger.warning(
                    f"Failed to submit payment to {payment.payment_type.value} network"
                )

            return success, network_ref

        except Exception as e:
            logger.error(f"Error submitting to network: {e}")
            return False, None

    @staticmethod
    def _submit_ach(payment: Payment) -> Tuple[bool, Optional[str]]:
        """
        Submit ACH payment to Federal Reserve network via ACH processor
        """
        try:
            # Validate ACH requirements
            if not payment.payee_routing or not payment.payee_account:
                logger.warning(f"Invalid ACH details for payment {payment.transaction_id}")
                return False, None

            if not payment.payee_name or payment.amount <= 0:
                logger.warning(f"Invalid ACH payment details for {payment.transaction_id}")
                return False, None

            # For production, integrate with actual ACH processor (FIS, Jack Henry, etc.)
            # This would use processor_api_key from AWS Secrets Manager
            try:
                processor = ACHProcessor(
                    processor_api_key="demo-key",  # TODO: Load from AWS Secrets Manager
                    sandbox_mode=True  # TODO: Use environment variable
                )

                # Create batch with single payment
                # Note: In production, batch multiple payments together for efficiency
                batch = processor.create_batch(
                    tenant=payment.tenant,  # Requires tenant object with bank details
                    payments=[payment]
                )

                # Generate NACHA file
                nacha_file = processor.generate_nacha_file([batch])

                # Submit to ACH processor
                confirmation = processor.submit_batch(nacha_file, batch)

                if confirmation:
                    logger.info(
                        f"ACH payment submitted successfully. "
                        f"Transaction: {payment.transaction_id}, "
                        f"Confirmation: {confirmation}"
                    )
                    return True, confirmation
                else:
                    logger.warning(f"ACH processor returned no confirmation for {payment.transaction_id}")
                    return False, None

            except AttributeError:
                # Fallback if tenant object doesn't have required attributes
                logger.warning(f"Cannot create ACH batch - missing tenant bank details for {payment.transaction_id}")
                return False, None

        except ValueError as e:
            logger.error(f"Invalid ACH data for payment {payment.transaction_id}: {e}")
            return False, None
        except Exception as e:
            logger.error(f"Error submitting ACH payment {payment.transaction_id}: {e}")
            return False, None

    @staticmethod
    def _submit_wire(payment: Payment) -> Tuple[bool, Optional[str]]:
        """
        Submit Wire transfer to Fedwire or SWIFT based on destination country
        """
        try:
            wire_gateway = WireGateway()

            # Determine if domestic or international
            is_international = payment.payee_country and payment.payee_country.upper() != "US"

            if is_international:
                # International wire - use SWIFT
                if not payment.payee_iban or not payment.payee_swift_code:
                    logger.warning(f"Invalid SWIFT details for payment {payment.transaction_id}")
                    return False, None

                wire_data = {
                    "transaction_id": payment.transaction_id,
                    "amount": payment.amount,
                    "currency": payment.currency or "USD",
                    "payer_name": payment.payer_name or "Payment Platform",
                    "payee_name": payment.payee_name,
                    "payee_iban": payment.payee_iban,
                    "payee_swift_code": payment.payee_swift_code,
                    "payee_country": payment.payee_country,
                    "description": payment.description or "Wire Transfer"
                }

                confirmation = wire_gateway.submit_swift(wire_data)
                if confirmation:
                    logger.info(
                        f"SWIFT wire transfer submitted. "
                        f"Transaction: {payment.transaction_id}, "
                        f"Confirmation: {confirmation}"
                    )
                    return True, confirmation
            else:
                # Domestic wire - use Fedwire
                if not payment.payee_routing or not payment.payee_account:
                    logger.warning(f"Invalid Fedwire details for payment {payment.transaction_id}")
                    return False, None

                wire_data = {
                    "transaction_id": payment.transaction_id,
                    "amount": payment.amount,
                    "currency": payment.currency or "USD",
                    "payer_name": payment.payer_name or "Payment Platform",
                    "payee_name": payment.payee_name,
                    "payee_routing": payment.payee_routing,
                    "payee_account": payment.payee_account,
                    "description": payment.description or "Wire Transfer"
                }

                confirmation = wire_gateway.submit_fedwire(wire_data)
                if confirmation:
                    logger.info(
                        f"Fedwire transfer submitted. "
                        f"Transaction: {payment.transaction_id}, "
                        f"Confirmation: {confirmation}"
                    )
                    return True, confirmation

            logger.warning(f"Wire gateway returned no confirmation for {payment.transaction_id}")
            return False, None

        except ValueError as e:
            logger.error(f"Invalid wire data for payment {payment.transaction_id}: {e}")
            return False, None
        except Exception as e:
            logger.error(f"Error submitting wire transfer {payment.transaction_id}: {e}")
            return False, None

    @staticmethod
    def _submit_rtp(payment: Payment) -> Tuple[bool, Optional[str]]:
        """
        Submit RTP (Real Time Payment) to FedNow network for instant settlement
        """
        try:
            # Validate RTP requirements
            if not payment.payee_routing or not payment.payee_account:
                logger.warning(f"Invalid RTP details for payment {payment.transaction_id}")
                return False, None

            if not payment.payee_name or payment.amount <= 0:
                logger.warning(f"Invalid RTP payment details for {payment.transaction_id}")
                return False, None

            # RTP uses FedNow network for instant payment settlement
            # TODO: Integrate with FedNow API service (separate from ACH)
            # FedNow API endpoints will be different from ACH

            # For now, similar to ACH but with RTP-specific routing
            try:
                processor = ACHProcessor(
                    processor_api_key="demo-key",  # TODO: Load from AWS Secrets Manager
                    sandbox_mode=True
                )

                # Create batch with single RTP payment
                batch = processor.create_batch(
                    tenant=payment.tenant,
                    payments=[payment]
                )

                # Generate RTP format file
                rtp_file = processor.generate_nacha_file([batch])

                # Submit to FedNow processor
                confirmation = processor.submit_batch(rtp_file, batch)

                if confirmation:
                    logger.info(
                        f"RTP payment submitted successfully. "
                        f"Transaction: {payment.transaction_id}, "
                        f"Confirmation: {confirmation}"
                    )
                    return True, confirmation
                else:
                    logger.warning(f"RTP processor returned no confirmation for {payment.transaction_id}")
                    return False, None

            except AttributeError:
                logger.warning(f"Cannot create RTP batch - missing tenant bank details for {payment.transaction_id}")
                return False, None

        except ValueError as e:
            logger.error(f"Invalid RTP data for payment {payment.transaction_id}: {e}")
            return False, None
        except Exception as e:
            logger.error(f"Error submitting RTP payment {payment.transaction_id}: {e}")
            return False, None

    @staticmethod
    def _submit_swift(payment: Payment) -> Tuple[bool, Optional[str]]:
        """
        Submit international payment via SWIFT (alias for wire submission with international routing)
        """
        try:
            # For explicit SWIFT payments, validate SWIFT requirements
            if not payment.payee_iban or not payment.payee_swift_code:
                logger.warning(f"Invalid SWIFT details for payment {payment.transaction_id}")
                return False, None

            wire_gateway = WireGateway()
            wire_data = {
                "transaction_id": payment.transaction_id,
                "amount": payment.amount,
                "currency": payment.currency or "USD",
                "payer_name": payment.payer_name or "Payment Platform",
                "payee_name": payment.payee_name,
                "payee_iban": payment.payee_iban,
                "payee_swift_code": payment.payee_swift_code,
                "payee_country": payment.payee_country or "Unknown",
                "description": payment.description or "SWIFT Transfer"
            }

            confirmation = wire_gateway.submit_swift(wire_data)
            if confirmation:
                logger.info(
                    f"SWIFT payment submitted successfully. "
                    f"Transaction: {payment.transaction_id}, "
                    f"Confirmation: {confirmation}"
                )
                return True, confirmation
            else:
                logger.warning(f"SWIFT gateway returned no confirmation for {payment.transaction_id}")
                return False, None

        except ValueError as e:
            logger.error(f"Invalid SWIFT data for payment {payment.transaction_id}: {e}")
            return False, None
        except Exception as e:
            logger.error(f"Error submitting SWIFT payment {payment.transaction_id}: {e}")
            return False, None

    @staticmethod
    def _fail_payment(
        db: Session,
        payment: Payment,
        failure_reason: str
    ) -> Tuple[bool, str]:
        """
        Mark payment as FAILED and record failure reason
        """
        try:
            payment.status = PaymentStatus.FAILED
            payment.failure_reason = failure_reason

            # Create status history
            status_history = PaymentStatusHistory(
                history_id=f"hist_{uuid.uuid4().hex[:12]}",
                transaction_id=payment.transaction_id,
                tenant_id=payment.tenant_id,
                previous_status=PaymentStatus.PROCESSING,
                new_status=PaymentStatus.FAILED,
                reason="Payment failed during settlement",
                changed_by=None,  # System operation, no specific user
                notes=failure_reason
            )
            db.add(status_history)
            db.commit()

            logger.warning(
                f"Payment marked as FAILED: {payment.transaction_id}. "
                f"Reason: {failure_reason}"
            )

            return False, failure_reason

        except Exception as e:
            logger.error(f"Error failing payment: {e}")
            return False, "Error marking payment as failed"

    @staticmethod
    def get_settlement_status(
        db: Session,
        tenant_id: str,
        transaction_id: str
    ) -> Dict:
        """
        Get settlement status for a payment
        """
        try:
            payment = PaymentCRUD.get_by_id(db, tenant_id, transaction_id)

            if not payment:
                return {"status": "error", "message": "Payment not found"}

            return {
                "transaction_id": transaction_id,
                "payment_status": payment.status.value if payment.status else None,
                "settlement_date": payment.settlement_date.isoformat() if payment.settlement_date else None,
                "network_reference": payment.network_reference,
                "failure_reason": payment.failure_reason,
                "amount": payment.amount,
                "currency": payment.currency,
                "payee": payment.payee_name
            }

        except Exception as e:
            logger.error(f"Error getting settlement status: {e}")
            return {"status": "error", "message": str(e)}

    @staticmethod
    def get_settled_ach_payments(
        db: Session,
        tenant_id: str,
        start_date,
        end_date
    ) -> list:
        """
        Get all settled ACH payments within a date range

        Returns: List of Payment objects for settled ACH payments
        """
        try:
            from datetime import date, datetime

            # Convert to datetime if date objects provided
            if isinstance(start_date, date) and not isinstance(start_date, datetime):
                start_date = datetime(start_date.year, start_date.month, start_date.day)
            if isinstance(end_date, date) and not isinstance(end_date, datetime):
                end_date = datetime(end_date.year, end_date.month, end_date.day, 23, 59, 59)

            payments = db.query(Payment).filter(
                Payment.tenant_id == tenant_id,
                Payment.payment_type == PaymentType.ACH,
                Payment.status == PaymentStatus.SETTLED,
                Payment.settlement_date >= start_date,
                Payment.settlement_date <= end_date
            ).order_by(Payment.settlement_date.asc()).all()

            logger.info(
                f"Retrieved {len(payments)} settled ACH payments for tenant {tenant_id} "
                f"between {start_date} and {end_date}"
            )

            return payments

        except Exception as e:
            logger.error(f"Error retrieving settled ACH payments: {e}")
            return []

print("✓ Settlement service loaded")
print("  - Process payments for settlement")
print("  - Submit to payment networks")
print("  - Handle settlement success/failure")
