"""
app/api/v1/endpoints/webhooks.py
Webhook endpoints for payment settlement confirmations
Handles ACH, Wire, and SWIFT settlement callbacks
"""

from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session
import logging
import hmac
import hashlib
from typing import Dict, Any

from app.db.database import get_db
from app.services.webhook_service import WebhookService
from app.db.crud import PaymentCRUD
from app.db.models import Payment, PaymentStatus

logger = logging.getLogger(__name__)

# ============= Router =============

router = APIRouter(
    prefix="/webhooks",
    tags=["Webhooks"]
)

# ============= WEBHOOK ENDPOINTS =============

@router.post(
    "/ach/settlement",
    summary="ACH settlement confirmation"
)
async def handle_ach_settlement(
    payload: Dict[str, Any],
    request: Request,
    db: Session = Depends(get_db)
):
    """
    Handle ACH settlement confirmation from processor

    This webhook is called by the ACH processor (FIS, Jack Henry, etc.) to confirm:
    - Batch acceptance/rejection
    - Individual entry settlement status
    - Failed entries with reasons

    **Security:**
    - Signature verified with HMAC-SHA256
    - Timestamp validated (within 5 minutes)
    - Idempotent processing (event_id prevents duplicates)

    **Payload Example:**
    ```json
    {
      "event_id": "evt_abc123def456",
      "event_type": "ach.settlement.confirmed",
      "batch_id": "ACH-XXXX-ABC123",
      "timestamp": 1704067200,
      "entries": [
        {
          "transaction_id": "txn_123",
          "status": "settled",
          "amount": 1000.00
        }
      ]
    }
    ```
    """

    try:
        # Get signature from header
        signature = request.headers.get("X-Webhook-Signature")
        if not signature:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Missing webhook signature"
            )

        # Get raw body for signature verification
        body = await request.body()

        # Verify signature
        if not WebhookService.verify_signature(
            body.decode(),
            signature,
            "ach"  # Use ACH webhook secret
        ):
            logger.warning(f"Invalid webhook signature for ACH settlement")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid webhook signature"
            )

        # Verify timestamp (prevent replay attacks)
        if not WebhookService.verify_timestamp(payload.get("timestamp"), max_age_seconds=300):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Webhook timestamp too old"
            )

        # Check for duplicate processing
        event_id = payload.get("event_id")
        if WebhookService.is_duplicate_event(db, event_id):
            logger.info(f"Duplicate ACH settlement event: {event_id}")
            return {"status": "processed", "message": "Duplicate event (already processed)"}

        # Process settlement for each entry
        results = []
        for entry in payload.get("entries", []):
            success, message = WebhookService.process_ach_settlement(
                db,
                entry.get("transaction_id"),
                entry.get("status"),
                entry.get("amount"),
                entry.get("error_code"),
                entry.get("error_message")
            )
            results.append({
                "transaction_id": entry.get("transaction_id"),
                "success": success,
                "message": message
            })

        # Record webhook event
        WebhookService.record_webhook_event(
            db,
            event_id,
            "ach.settlement.confirmed",
            payload,
            "success"
        )

        logger.info(f"ACH settlement processed: {event_id}, {len(results)} entries")

        return {
            "status": "processed",
            "event_id": event_id,
            "entries_processed": len(results),
            "results": results
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error processing ACH settlement webhook: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error processing webhook"
        )


@router.post(
    "/wire/settlement",
    summary="Wire transfer settlement confirmation"
)
async def handle_wire_settlement(
    payload: Dict[str, Any],
    request: Request,
    db: Session = Depends(get_db)
):
    """
    Handle wire transfer settlement confirmation (Fedwire or SWIFT)

    **Fedwire Payload:**
    - confirmation_number: Fedwire confirmation
    - status: settled, failed, reversed
    - amount, settlement_date

    **SWIFT Payload:**
    - uetr: Unique End-to-End Transaction Reference
    - status: settled, rejected, returned
    - amount, currency, settlement_date, reason_code
    """

    try:
        # Verify signature
        signature = request.headers.get("X-Webhook-Signature")
        if not signature:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Missing webhook signature"
            )

        body = await request.body()
        if not WebhookService.verify_signature(
            body.decode(),
            signature,
            "wire"
        ):
            logger.warning("Invalid webhook signature for wire settlement")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid webhook signature"
            )

        # Verify timestamp
        if not WebhookService.verify_timestamp(payload.get("timestamp"), max_age_seconds=600):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Webhook timestamp too old"
            )

        # Check for duplicates
        event_id = payload.get("event_id")
        if WebhookService.is_duplicate_event(db, event_id):
            logger.info(f"Duplicate wire settlement event: {event_id}")
            return {"status": "processed", "message": "Duplicate event"}

        # Process wire settlement
        transaction_id = payload.get("transaction_id")
        status_value = payload.get("status")
        amount = payload.get("amount")
        error_message = payload.get("error_message")

        success, message = WebhookService.process_wire_settlement(
            db,
            transaction_id,
            status_value,
            amount,
            error_message
        )

        # Record event
        WebhookService.record_webhook_event(
            db,
            event_id,
            "wire.settlement.confirmed",
            payload,
            "success" if success else "failure"
        )

        logger.info(f"Wire settlement processed: {event_id}, Status: {success}")

        return {
            "status": "processed",
            "event_id": event_id,
            "transaction_id": transaction_id,
            "success": success,
            "message": message
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error processing wire settlement webhook: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error processing webhook"
        )


@router.post(
    "/rtp/settlement",
    summary="RTP (FedNow) settlement confirmation"
)
async def handle_rtp_settlement(
    payload: Dict[str, Any],
    request: Request,
    db: Session = Depends(get_db)
):
    """
    Handle RTP (Real Time Payment) settlement confirmation from FedNow

    RTP settles instantly (typically <30 seconds)

    **Payload:**
    - transaction_id: Payment transaction ID
    - rtp_reference: FedNow reference number
    - status: settled, failed
    - amount, timestamp
    - failure_reason (if failed)
    """

    try:
        # Verify signature
        signature = request.headers.get("X-Webhook-Signature")
        if not signature:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Missing webhook signature"
            )

        body = await request.body()
        if not WebhookService.verify_signature(
            body.decode(),
            signature,
            "rtp"
        ):
            logger.warning("Invalid webhook signature for RTP settlement")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid webhook signature"
            )

        # RTP has shorter timestamp validation (instant settlement)
        if not WebhookService.verify_timestamp(payload.get("timestamp"), max_age_seconds=60):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Webhook timestamp too old"
            )

        # Prevent duplicate processing
        event_id = payload.get("event_id")
        if WebhookService.is_duplicate_event(db, event_id):
            return {"status": "processed", "message": "Duplicate event"}

        # Process RTP settlement
        transaction_id = payload.get("transaction_id")
        rtp_reference = payload.get("rtp_reference")
        status_value = payload.get("status")
        amount = payload.get("amount")

        success, message = WebhookService.process_rtp_settlement(
            db,
            transaction_id,
            rtp_reference,
            status_value,
            amount
        )

        # Record event
        WebhookService.record_webhook_event(
            db,
            event_id,
            "rtp.settlement.confirmed",
            payload,
            "success" if success else "failure"
        )

        logger.info(f"RTP settlement processed: {rtp_reference}, Success: {success}")

        return {
            "status": "processed",
            "event_id": event_id,
            "transaction_id": transaction_id,
            "rtp_reference": rtp_reference,
            "success": success
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error processing RTP settlement webhook: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error processing webhook"
        )


@router.get(
    "/test",
    summary="Test webhook endpoint"
)
async def test_webhook():
    """
    Test endpoint to verify webhook connectivity

    Used by processors to validate webhook configuration
    """
    return {
        "status": "ok",
        "message": "Webhook endpoint is reachable",
        "timestamp": logger.info("Test webhook called")
    }


print("✓ Webhook endpoints loaded")
print("  - POST /webhooks/ach/settlement - ACH settlement confirmation")
print("  - POST /webhooks/wire/settlement - Wire settlement confirmation")
print("  - POST /webhooks/rtp/settlement - RTP settlement confirmation")
