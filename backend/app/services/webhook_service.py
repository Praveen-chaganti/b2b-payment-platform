"""
app/services/webhook_service.py
Webhook processing service for settlement confirmations
Handles signature verification, idempotency, and event processing
"""

from sqlalchemy.orm import Session
from datetime import datetime, timedelta
import hmac
import hashlib
import logging
from typing import Tuple, Dict, Any

from app.db.models import Payment, PaymentStatus, PaymentStatusHistory, WebhookEvent
from app.db.crud import PaymentCRUD
import uuid

logger = logging.getLogger(__name__)

# ============= WEBHOOK CONFIGURATION =============

WEBHOOK_SECRETS = {
    "ach": "ach_secret_key_from_env",      # Load from AWS Secrets Manager
    "wire": "wire_secret_key_from_env",
    "rtp": "rtp_secret_key_from_env",
}


class WebhookService:
    """Service for processing and validating webhooks"""

    @staticmethod
    def verify_signature(
        payload: str,
        signature: str,
        webhook_type: str
    ) -> bool:
        """
        Verify webhook signature using HMAC-SHA256

        Args:
            payload: Request body as string
            signature: Signature header value
            webhook_type: Type of webhook (ach, wire, rtp)

        Returns:
            True if signature is valid
        """
        try:
            secret = WEBHOOK_SECRETS.get(webhook_type, "")

            # Calculate expected signature
            expected_signature = hmac.new(
                secret.encode(),
                payload.encode(),
                hashlib.sha256
            ).hexdigest()

            # Compare signatures with timing attack protection
            is_valid = hmac.compare_digest(signature, expected_signature)

            if not is_valid:
                logger.warning(
                    f"Invalid webhook signature for {webhook_type}. "
                    f"Expected: {expected_signature[:8]}..., Got: {signature[:8]}..."
                )

            return is_valid

        except Exception as e:
            logger.error(f"Error verifying webhook signature: {e}")
            return False

    @staticmethod
    def verify_timestamp(
        timestamp: int,
        max_age_seconds: int = 300
    ) -> bool:
        """
        Verify webhook timestamp is recent (prevent replay attacks)

        Args:
            timestamp: Webhook timestamp (Unix epoch seconds)
            max_age_seconds: Maximum age in seconds (default 5 minutes)

        Returns:
            True if timestamp is within acceptable range
        """
        try:
            webhook_time = datetime.fromtimestamp(timestamp)
            current_time = datetime.utcnow()
            time_diff = (current_time - webhook_time).total_seconds()

            if time_diff > max_age_seconds:
                logger.warning(
                    f"Webhook timestamp too old: {time_diff} seconds old "
                    f"(max allowed: {max_age_seconds})"
                )
                return False

            if time_diff < -60:  # More than 1 minute in the future
                logger.warning(
                    f"Webhook timestamp in future: {abs(time_diff)} seconds"
                )
                return False

            return True

        except Exception as e:
            logger.error(f"Error verifying webhook timestamp: {e}")
            return False

    @staticmethod
    def is_duplicate_event(
        db: Session,
        event_id: str
    ) -> bool:
        """
        Check if webhook event has already been processed

        Args:
            db: Database session
            event_id: Unique event ID from webhook

        Returns:
            True if event was already processed
        """
        try:
            existing = db.query(WebhookEvent).filter(
                WebhookEvent.event_id == event_id
            ).first()

            return existing is not None

        except Exception as e:
            logger.error(f"Error checking duplicate event: {e}")
            return False

    @staticmethod
    def record_webhook_event(
        db: Session,
        event_id: str,
        event_type: str,
        payload: Dict[str, Any],
        status: str = "success"
    ) -> None:
        """
        Record webhook event in database for audit trail

        Args:
            db: Database session
            event_id: Unique event ID
            event_type: Type of event (e.g., ach.settlement.confirmed)
            payload: Full event payload
            status: Processing status (success, failure)
        """
        try:
            webhook_event = WebhookEvent(
                webhook_event_id=f"wh_{uuid.uuid4().hex[:12]}",
                event_id=event_id,
                event_type=event_type,
                payload=payload,
                status=status,
                received_at=datetime.utcnow(),
                processed_at=datetime.utcnow()
            )

            db.add(webhook_event)
            db.commit()

            logger.info(f"Recorded webhook event: {event_id} ({event_type})")

        except Exception as e:
            logger.error(f"Error recording webhook event: {e}")
            db.rollback()

    @staticmethod
    def process_ach_settlement(
        db: Session,
        transaction_id: str,
        settlement_status: str,
        amount: float,
        error_code: str = None,
        error_message: str = None
    ) -> Tuple[bool, str]:
        """
        Process ACH settlement confirmation

        Args:
            db: Database session
            transaction_id: Payment transaction ID
            settlement_status: Settlement status (settled, failed, returned)
            amount: Settled amount
            error_code: Error code if failed
            error_message: Error message if failed

        Returns:
            (success, message)
        """
        try:
            payment = db.query(Payment).filter(
                Payment.transaction_id == transaction_id
            ).first()

            if not payment:
                return False, f"Payment not found: {transaction_id}"

            if settlement_status == "settled":
                # Mark as settled
                payment.status = PaymentStatus.SETTLED
                payment.settlement_date = datetime.utcnow()
                payment.network_reference = f"ACH-{transaction_id[:8]}"

                # Create status history
                history = PaymentStatusHistory(
                    history_id=f"hist_{uuid.uuid4().hex[:12]}",
                    transaction_id=transaction_id,
                    tenant_id=payment.tenant_id,
                    previous_status=PaymentStatus.PROCESSING,
                    new_status=PaymentStatus.SETTLED,
                    reason="ACH settlement confirmed",
                    changed_by="webhook:ach",
                    notes=f"Amount: ${amount}"
                )
                db.add(history)

                logger.info(f"ACH payment settled: {transaction_id}, Amount: ${amount}")
                message = f"ACH settlement confirmed: ${amount}"

            elif settlement_status in ["failed", "returned"]:
                # Mark as failed
                payment.status = PaymentStatus.FAILED
                payment.failure_reason = error_message or "ACH settlement failed"
                payment.failure_code = error_code

                # Create status history
                history = PaymentStatusHistory(
                    history_id=f"hist_{uuid.uuid4().hex[:12]}",
                    transaction_id=transaction_id,
                    tenant_id=payment.tenant_id,
                    previous_status=PaymentStatus.PROCESSING,
                    new_status=PaymentStatus.FAILED,
                    reason="ACH settlement failed",
                    changed_by="webhook:ach",
                    notes=f"Error: {error_message} (Code: {error_code})"
                )
                db.add(history)

                logger.warning(
                    f"ACH payment failed: {transaction_id}, "
                    f"Error: {error_message} ({error_code})"
                )
                message = f"ACH settlement failed: {error_message}"

            else:
                return False, f"Unknown settlement status: {settlement_status}"

            db.commit()
            return True, message

        except Exception as e:
            logger.error(f"Error processing ACH settlement: {e}")
            db.rollback()
            return False, str(e)

    @staticmethod
    def process_wire_settlement(
        db: Session,
        transaction_id: str,
        settlement_status: str,
        amount: float,
        error_message: str = None
    ) -> Tuple[bool, str]:
        """
        Process wire transfer settlement confirmation

        Args:
            db: Database session
            transaction_id: Payment transaction ID
            settlement_status: Settlement status (settled, failed, rejected, returned)
            amount: Settled amount
            error_message: Error message if failed

        Returns:
            (success, message)
        """
        try:
            payment = db.query(Payment).filter(
                Payment.transaction_id == transaction_id
            ).first()

            if not payment:
                return False, f"Payment not found: {transaction_id}"

            if settlement_status == "settled":
                payment.status = PaymentStatus.SETTLED
                payment.settlement_date = datetime.utcnow()
                payment.network_reference = f"WIRE-{transaction_id[:8]}"

                history = PaymentStatusHistory(
                    history_id=f"hist_{uuid.uuid4().hex[:12]}",
                    transaction_id=transaction_id,
                    tenant_id=payment.tenant_id,
                    previous_status=PaymentStatus.PROCESSING,
                    new_status=PaymentStatus.SETTLED,
                    reason="Wire settlement confirmed",
                    changed_by="webhook:wire",
                    notes=f"Amount: ${amount}"
                )
                db.add(history)

                logger.info(f"Wire payment settled: {transaction_id}, Amount: ${amount}")
                message = f"Wire transfer settled: ${amount}"

            else:
                # Failed, rejected, or returned
                payment.status = PaymentStatus.FAILED
                payment.failure_reason = error_message or f"Wire settlement {settlement_status}"

                history = PaymentStatusHistory(
                    history_id=f"hist_{uuid.uuid4().hex[:12]}",
                    transaction_id=transaction_id,
                    tenant_id=payment.tenant_id,
                    previous_status=PaymentStatus.PROCESSING,
                    new_status=PaymentStatus.FAILED,
                    reason="Wire settlement failed",
                    changed_by="webhook:wire",
                    notes=error_message or ""
                )
                db.add(history)

                logger.warning(f"Wire payment {settlement_status}: {transaction_id}")
                message = f"Wire transfer {settlement_status}: {error_message}"

            db.commit()
            return True, message

        except Exception as e:
            logger.error(f"Error processing wire settlement: {e}")
            db.rollback()
            return False, str(e)

    @staticmethod
    def process_rtp_settlement(
        db: Session,
        transaction_id: str,
        rtp_reference: str,
        settlement_status: str,
        amount: float
    ) -> Tuple[bool, str]:
        """
        Process RTP (Real Time Payment) settlement confirmation

        RTP settles instantly, so this is typically a confirmation of immediate settlement

        Args:
            db: Database session
            transaction_id: Payment transaction ID
            rtp_reference: FedNow reference number
            settlement_status: Settlement status (settled, failed)
            amount: Amount

        Returns:
            (success, message)
        """
        try:
            payment = db.query(Payment).filter(
                Payment.transaction_id == transaction_id
            ).first()

            if not payment:
                return False, f"Payment not found: {transaction_id}"

            if settlement_status == "settled":
                payment.status = PaymentStatus.SETTLED
                payment.settlement_date = datetime.utcnow()
                payment.network_reference = rtp_reference

                history = PaymentStatusHistory(
                    history_id=f"hist_{uuid.uuid4().hex[:12]}",
                    transaction_id=transaction_id,
                    tenant_id=payment.tenant_id,
                    previous_status=PaymentStatus.PROCESSING,
                    new_status=PaymentStatus.SETTLED,
                    reason="RTP settlement confirmed",
                    changed_by="webhook:rtp",
                    notes=f"Reference: {rtp_reference}, Amount: ${amount}"
                )
                db.add(history)

                logger.info(f"RTP payment settled instantly: {transaction_id}")
                message = f"RTP transfer settled: ${amount}"

            else:
                payment.status = PaymentStatus.FAILED
                payment.failure_reason = "RTP settlement failed"

                history = PaymentStatusHistory(
                    history_id=f"hist_{uuid.uuid4().hex[:12]}",
                    transaction_id=transaction_id,
                    tenant_id=payment.tenant_id,
                    previous_status=PaymentStatus.PROCESSING,
                    new_status=PaymentStatus.FAILED,
                    reason="RTP settlement failed",
                    changed_by="webhook:rtp"
                )
                db.add(history)

                logger.warning(f"RTP payment failed: {transaction_id}")
                message = "RTP transfer failed"

            db.commit()
            return True, message

        except Exception as e:
            logger.error(f"Error processing RTP settlement: {e}")
            db.rollback()
            return False, str(e)


print("✓ Webhook service loaded")
print("  - Signature verification (HMAC-SHA256)")
print("  - Timestamp validation")
print("  - Idempotent processing")
print("  - Settlement confirmation handling")
