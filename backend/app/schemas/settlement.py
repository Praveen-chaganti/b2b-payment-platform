"""
Settlement request/response schemas
"""

from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime


class BatchProcessRequest(BaseModel):
    """Request body for batch settlement processing"""
    payment_ids: List[str] = Field(
        ...,
        description="List of transaction IDs to process (supports up to 1000 IDs)",
        min_items=1,
        max_items=1000
    )
    status_filter: Optional[str] = Field(
        None,
        description="Optional filter by payment status (e.g., 'processing')"
    )

    class Config:
        schema_extra = {
            "example": {
                "payment_ids": ["txn_001", "txn_002", "txn_003"],
                "status_filter": "processing"
            }
        }


class SettlementDetail(BaseModel):
    """Details of a single settlement operation"""
    transaction_id: str
    status: str = Field(..., description="'success', 'failed', or 'error'")
    message: str


class BatchProcessResponse(BaseModel):
    """Response from batch settlement processing"""
    total: int = Field(..., description="Total payments processed")
    successful: int = Field(..., description="Number of successful settlements")
    failed: int = Field(..., description="Number of failed settlements")
    details: List[SettlementDetail] = Field(
        ...,
        description="Detailed results for each payment"
    )


class SettlementStatus(BaseModel):
    """Settlement status information"""
    transaction_id: str
    status: str
    settlement_date: Optional[datetime] = None
    network_reference: Optional[str] = None
    failure_reason: Optional[str] = None
