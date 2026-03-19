"""
app/api/v1/endpoints/settlement.py
Payment settlement and processing endpoints
"""

from fastapi import APIRouter, Depends, HTTPException, status, Query
from fastapi.responses import FileResponse, StreamingResponse
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import date
import logging
from io import BytesIO

from app.db.database import get_db
from app.core.security import get_current_user, check_permission
from app.services.settlement_service import SettlementService
from app.db.crud import PaymentCRUD
from app.schemas.settlement import BatchProcessRequest, BatchProcessResponse

logger = logging.getLogger(__name__)

# ============= Router =============

router = APIRouter(
    prefix="/settlements",
    tags=["Settlement"]
)

# ============= PROCESS BATCH PAYMENTS =============
# NOTE: This route MUST come before /{transaction_id}/process so "batch" doesn't match as transaction_id

@router.post(
    "/batch/process",
    summary="Process multiple payments for settlement",
    response_model=BatchProcessResponse
)
async def process_batch_payments(
    request: BatchProcessRequest,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    _: None = Depends(check_permission("payment:process"))
):
    """
    Process multiple payments for settlement in batch

    Can process up to 1000 payments in a single request.

    **Request Body:**
    - payment_ids: List of transaction IDs to process (required, max 1000 items)
    - status_filter: Optional filter by payment status

    **Returns:** Batch processing results with success/failure counts and details
    """

    tenant_id = current_user["tenant_id"]

    logger.info(
        f"Processing batch settlements - User: {current_user['user_id']}, "
        f"Payment IDs: {len(request.payment_ids)}, Filter: {request.status_filter}"
    )

    try:
        from app.db.models import Payment, PaymentStatus

        # Build query
        query = db.query(Payment).filter(
            Payment.tenant_id == tenant_id,
            Payment.status == PaymentStatus.PROCESSING
        )

        # Filter by specific IDs if provided
        if request.payment_ids:
            query = query.filter(Payment.transaction_id.in_(request.payment_ids))

        payments_to_process = query.all()

        results = {
            "total": len(payments_to_process),
            "successful": 0,
            "failed": 0,
            "details": []
        }

        # Process each payment
        for payment in payments_to_process:
            try:
                success, message = SettlementService.process_payment(
                    db, tenant_id, payment.transaction_id
                )

                if success:
                    results["successful"] += 1
                    results["details"].append({
                        "transaction_id": payment.transaction_id,
                        "status": "success",
                        "message": message
                    })
                else:
                    results["failed"] += 1
                    results["details"].append({
                        "transaction_id": payment.transaction_id,
                        "status": "failed",
                        "message": message
                    })

            except Exception as e:
                results["failed"] += 1
                results["details"].append({
                    "transaction_id": payment.transaction_id,
                    "status": "error",
                    "message": str(e)
                })

        logger.info(
            f"Batch settlement complete: {results['successful']} successful, "
            f"{results['failed']} failed out of {results['total']}"
        )

        return results

    except Exception as e:
        logger.error(f"Error processing batch settlements: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error processing batch settlements"
        )

# ============= PROCESS SINGLE PAYMENT =============

@router.post(
    "/{transaction_id}/process",
    summary="Process a payment for settlement"
)
async def process_payment(
    transaction_id: str,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    _: None = Depends(check_permission("payment:process"))
):
    """
    Process a payment for settlement

    Payment must be in PROCESSING status (all approvals complete)
    This moves it through:
    - Compliance check
    - Fraud analysis
    - Network submission
    - Settlement (or failure)

    **Required Permission:** payment:process

    **Path Parameters:**
    - transaction_id: Payment transaction ID

    **Returns:** Settlement result with status and network reference
    """

    tenant_id = current_user["tenant_id"]

    logger.info(
        f"Processing payment for settlement - Transaction: {transaction_id}, "
        f"User: {current_user['user_id']}"
    )

    try:
        # Verify payment exists and belongs to tenant
        payment = PaymentCRUD.get_by_id(db, tenant_id, transaction_id)
        if not payment:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Payment not found"
            )

        # Process the payment
        success, message = SettlementService.process_payment(
            db, tenant_id, transaction_id
        )

        if success:
            # Get updated payment info
            payment = PaymentCRUD.get_by_id(db, tenant_id, transaction_id)

            logger.info(f"Payment processed successfully: {transaction_id}")

            return {
                "status": "success",
                "message": message,
                "transaction_id": transaction_id,
                "payment_status": payment.status.value if payment.status else None,
                "network_reference": payment.network_reference,
                "settlement_date": payment.settlement_date.isoformat() if payment.settlement_date else None
            }
        else:
            logger.warning(f"Payment processing failed: {transaction_id}. Reason: {message}")

            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=message
            )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error processing payment: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error processing payment"
        )

# ============= GET SETTLEMENT STATUS =============

@router.get(
    "/{transaction_id}/status",
    summary="Get settlement status for a payment"
)
async def get_settlement_status(
    transaction_id: str,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    _: None = Depends(check_permission("payment:view"))
):
    """
    Get current settlement status for a payment

    **Required Permission:** payment:view

    **Path Parameters:**
    - transaction_id: Payment transaction ID

    **Returns:** Settlement status with dates, references, and any failure reasons
    """

    tenant_id = current_user["tenant_id"]

    logger.info(f"Getting settlement status for: {transaction_id}")

    try:
        status_info = SettlementService.get_settlement_status(
            db, tenant_id, transaction_id
        )

        if "error" in status_info:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=status_info["message"]
            )

        logger.info(f"Settlement status retrieved: {transaction_id}")
        return status_info

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting settlement status: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error retrieving settlement status"
        )

# ============= RETRY FAILED PAYMENT =============

@router.post(
    "/{transaction_id}/retry",
    summary="Retry a failed payment settlement"
)
async def retry_payment_settlement(
    transaction_id: str,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    _: None = Depends(check_permission("payment:process"))
):
    """
    Retry settlement for a previously failed payment

    **Required Permission:** payment:process

    **Path Parameters:**
    - transaction_id: Payment transaction ID

    **Returns:** Retry result
    """

    tenant_id = current_user["tenant_id"]

    logger.info(
        f"Retrying payment settlement - Transaction: {transaction_id}, "
        f"User: {current_user['user_id']}"
    )

    try:
        from app.db.models import PaymentStatus

        # Verify payment exists
        payment = PaymentCRUD.get_by_id(db, tenant_id, transaction_id)
        if not payment:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Payment not found"
            )

        # Only allow retry for FAILED payments
        if payment.status != PaymentStatus.FAILED:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Can only retry FAILED payments. Current status: {payment.status.value}"
            )

        # Reset to PROCESSING for retry
        payment.status = PaymentStatus.PROCESSING
        payment.failure_reason = None
        db.commit()

        # Try processing again
        success, message = SettlementService.process_payment(
            db, tenant_id, transaction_id
        )

        if success:
            logger.info(f"Payment retry successful: {transaction_id}")

            return {
                "status": "success",
                "message": f"Payment retry successful. {message}",
                "transaction_id": transaction_id,
                "payment_status": "settled"
            }
        else:
            logger.warning(f"Payment retry failed: {transaction_id}")

            return {
                "status": "failed",
                "message": message,
                "transaction_id": transaction_id
            }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error retrying payment: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error retrying payment settlement"
        )

# ============= NACHA REPORT DOWNLOAD =============

@router.get(
    "/nacha-report",
    summary="Download NACHA file for settled ACH payments"
)
async def get_nacha_report(
    start_date: date = Query(..., description="Start date (ISO 8601 format)"),
    end_date: date = Query(..., description="End date (ISO 8601 format)"),
    format: str = Query("nacha", regex="^(nacha|json)$", description="Output format: 'nacha' for file download or 'json' for preview"),
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    _: None = Depends(check_permission("payment:view"))
):
    """
    Download NACHA file for settled ACH payments or preview summary

    Retrieves all settled ACH payments within the specified date range and formats them as a NACHA file.

    **Required Permission:** payment:view

    **Query Parameters:**
    - start_date: Start date (ISO 8601, inclusive) - Required
    - end_date: End date (ISO 8601, inclusive) - Required
    - format: Output format - "nacha" (default) for downloadable file or "json" for preview summary

    **Returns:**
    - Format "nacha": NACHA formatted file (94-character records with CRLF line endings)
    - Format "json": JSON summary with batch details and payment count

    **Error Responses:**
    - 400: Invalid date range (start_date > end_date) or no payments found
    - 403: User lacks payment:view permission
    - 500: Error generating NACHA file
    """

    tenant_id = current_user["tenant_id"]

    # Validate date range
    if start_date > end_date:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="start_date must be before or equal to end_date"
        )

    logger.info(
        f"Generating NACHA report - User: {current_user['user_id']}, "
        f"Date Range: {start_date} to {end_date}, Format: {format}"
    )

    try:
        from app.services.settlement_service import SettlementService
        from app.services.ach_processor import ACHProcessor

        # Query settled ACH payments in date range
        payments = SettlementService.get_settled_ach_payments(
            db, tenant_id, start_date, end_date
        )

        if not payments:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"No settled ACH payments found between {start_date} and {end_date}"
            )

        logger.info(f"Found {len(payments)} settled ACH payments for NACHA report")

        # Handle JSON preview format
        if format == "json":
            summary = {
                "start_date": start_date.isoformat(),
                "end_date": end_date.isoformat(),
                "total_payments": len(payments),
                "total_amount": sum(p.amount for p in payments),
                "currency": payments[0].currency if payments else "USD",
                "payments": [
                    {
                        "transaction_id": p.transaction_id,
                        "amount": p.amount,
                        "payee_name": p.payee_name,
                        "settlement_date": p.settlement_date.isoformat() if p.settlement_date else None,
                        "network_reference": p.network_reference,
                        "status": p.status.value if p.status else None
                    }
                    for p in payments
                ]
            }
            return summary

        # Generate NACHA file for download
        try:
            processor = ACHProcessor(processor_api_key="demo-key", sandbox_mode=True)

            # Create batch with settled payments
            # Note: In production, organize payments into proper ACH batches
            batch = processor.create_batch(
                tenant=payments[0].tenant,
                payments=payments
            )

            # Generate NACHA formatted file content
            nacha_content = processor.generate_nacha_file([batch])

            logger.info(f"NACHA file generated successfully with {len(payments)} payments")

            # Return as downloadable file
            filename = f"NACHA_{start_date.isoformat()}_to_{end_date.isoformat()}.txt"

            # Convert content to bytes for streaming
            content_bytes = nacha_content.encode('utf-8') if isinstance(nacha_content, str) else nacha_content

            return StreamingResponse(
                iter([content_bytes]),
                media_type="application/octet-stream",
                headers={
                    "Content-Disposition": f'attachment; filename="{filename}"',
                    "Cache-Control": "no-cache, no-store, must-revalidate"
                }
            )

        except AttributeError as e:
            logger.error(f"Cannot create NACHA batch - missing tenant details: {e}")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Cannot generate NACHA file - missing required tenant bank details"
            )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error generating NACHA report: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error generating NACHA file"
        )

print("✓ Settlement endpoints loaded")
print("  - POST /settlements/{id}/process - Process payment for settlement")
print("  - GET /settlements/{id}/status - Get settlement status")
print("  - POST /settlements/batch/process - Process batch settlements")
print("  - POST /settlements/{id}/retry - Retry failed settlement")
print("  - GET /settlements/nacha-report - Download NACHA file for settled ACH payments")
