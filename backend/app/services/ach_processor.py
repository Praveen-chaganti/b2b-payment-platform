"""
app/services/ach_processor.py
ACH payment processing with NACHA file format support
Handles ACH batch creation, NACHA file generation, and submission
"""

from datetime import datetime, timedelta
from typing import List, Optional, Tuple
from enum import Enum
import logging
import uuid

from app.db.models import Payment, PaymentStatus, Account, Tenant

logger = logging.getLogger(__name__)


class TransactionCode(Enum):
    """NACHA transaction codes"""
    CHECKING_DEBIT = "27"      # PPD - Prearranged Payment and Deposit
    CHECKING_CREDIT = "22"
    SAVINGS_DEBIT = "37"
    SAVINGS_CREDIT = "32"


class ACHBatch:
    """Represents a batch of ACH payments ready for NACHA file"""

    def __init__(
        self,
        tenant_id: str,
        company_name: str,
        routing_number: str,
        account_number: str,
        effective_date: datetime
    ):
        self.tenant_id = tenant_id
        self.company_name = company_name
        self.routing_number = routing_number
        self.account_number = account_number
        self.effective_date = effective_date
        self.payments: List[Payment] = []
        self.batch_id = str(uuid.uuid4().hex[:6])

    def add_payment(self, payment: Payment) -> None:
        """Add payment to batch"""
        if not self._validate_payment(payment):
            raise ValueError(f"Invalid payment for ACH: {payment.transaction_id}")
        self.payments.append(payment)

    def _validate_payment(self, payment: Payment) -> bool:
        """Validate payment has required ACH fields"""
        return (
            payment.payee_routing and
            payment.payee_account and
            payment.payee_name and
            payment.amount > 0
        )

    def get_batch_count(self) -> int:
        """Get number of entries in batch"""
        return len(self.payments)

    def get_total_amount(self) -> float:
        """Get total amount of batch"""
        return sum(p.amount for p in self.payments)

    def get_hash_total(self) -> str:
        """Calculate hash total (last 10 digits of sum of routing numbers)"""
        total = sum(int(p.payee_routing) for p in self.payments if p.payee_routing)
        return str(total)[-10:]


class NACHAFormatter:
    """
    Generates NACHA format files for ACH submission
    NACHA = National Automated Clearing House Association format
    """

    # NACHA Record type codes (single character)
    FILE_HEADER = "1"
    BATCH_HEADER = "5"
    ENTRY_DETAIL = "6"  # 6xx for detail records
    BATCH_CONTROL = "8"
    FILE_CONTROL = "9"

    # Field widths for NACHA format
    RECORD_LENGTH = 94
    BLOCK_SIZE = 10

    def __init__(self, immediate_dest: str, immediate_origin: str, file_id: str):
        """
        Initialize NACHA formatter

        Args:
            immediate_dest: Receiving bank routing number (10 digits)
            immediate_origin: Originating bank routing number (10 digits)
            file_id: File ID (12 alphanumeric characters)
        """
        self.immediate_dest = immediate_dest.rjust(10)
        self.immediate_origin = immediate_origin.rjust(10)
        self.file_id = file_id.rjust(6)
        self.records: List[str] = []

    def create_file(self, batches: List[ACHBatch]) -> str:
        """
        Create complete NACHA file from batches

        Returns:
            Complete NACHA format string with newlines
        """
        self.records = []

        # File header
        self._add_file_header()

        # Batch records
        for batch in batches:
            self._add_batch(batch)

        # File control
        self._add_file_control(batches)

        # Add padding to reach multiple of 10 records (block size)
        self._add_padding()

        return "\r\n".join(self.records)

    def _add_file_header(self) -> None:
        """1 - File Header Record"""
        now = datetime.utcnow()
        header = (
            "1"  # Record type code
            f" {self.immediate_dest}"  # Immediate destination (10 chars)
            f" {self.immediate_origin}"  # Immediate origin (10 chars)
            f"{now.strftime('%y%m%d')}"  # File creation date (YYMMDD)
            f"{now.strftime('%H%M%S')}"  # File creation time (HHMMSS)
            f"{1:06d}"  # File identification number
            "094101"  # Record size & blocking factor & version
            "000000000"  # Filler
        )
        self.records.append(self._pad_record(header))

    def _add_batch(self, batch: ACHBatch) -> None:
        """Add batch header, entries, and control"""
        # Batch header
        self._add_batch_header(batch)

        # Entry detail records
        entry_count = 0
        for payment in batch.payments:
            self._add_entry_detail(payment, batch, entry_count)
            entry_count += 1

        # Batch control
        self._add_batch_control(batch, entry_count)

    def _add_batch_header(self, batch: ACHBatch) -> None:
        """5 - Batch Header Record"""
        now = datetime.utcnow()
        header = (
            "5"  # Record type code
            "200"  # Service class code (200 = mixed, 220 = credits, 225 = debits)
            f"{batch.company_name:16}"  # Company name (16 chars)
            f"{'':20}"  # Company discretionary data (20 chars filler)
            f"{batch.routing_number[:8]:8}"  # Company ID (8 chars from routing)
            "PPD"  # Standard entry class (PPD = Prearranged Payment & Deposit)
            "TRANSFER  "  # Company entry description (10 chars)
            f"{(now + timedelta(days=1)).strftime('%y%m%d')}"  # Settlement date
            f"{now.strftime('%y%m%d')}"  # Origination date
            "000001"  # Batch sequence number
            "000000"  # Effective entry date
            "000"  # Settlement information
            "1"  # Originating DFI identification (1 char)
            f"{batch.routing_number:8}"  # Originating DFI routing
        )
        self.records.append(self._pad_record(header))

    def _add_entry_detail(
        self,
        payment: Payment,
        batch: ACHBatch,
        sequence: int
    ) -> None:
        """6 - Entry Detail Record"""
        # Determine transaction code based on payment type
        if payment.payee_account.startswith("SAVINGS"):
            trans_code = "32"  # Credit to savings
        else:
            trans_code = "22"  # Credit to checking

        detail = (
            "6"  # Record type code
            f"{trans_code}"  # Transaction code (22/32 for credits)
            f"{payment.payee_routing:9}"  # Receiving DFI routing (9 digits)
            f"{payment.payee_account:17}"  # DFI account number (17 chars max)
            f"{int(payment.amount * 100):010d}"  # Amount in cents (10 digits)
            f"{payment.transaction_id[:15]:15}"  # Individual identification (15 chars)
            f"{payment.payee_name[:22]:22}"  # Individual name (22 chars)
            f"{' ':2}"  # Discretionary data (2 spaces)
            "0"  # Addenda record indicator (0 = no addenda)
            f"{batch.routing_number:8}"  # Originating DFI routing (8 digits)
            f"{sequence + 1:07d}"  # Batch entry sequence number
        )
        self.records.append(self._pad_record(detail))

    def _add_batch_control(self, batch: ACHBatch, entry_count: int) -> None:
        """8 - Batch Control Record"""
        total_debit = 0  # No debits in this implementation
        total_credit = batch.get_total_amount()

        # Get hash total and pad to 10 digits
        hash_total = batch.get_hash_total().rjust(10, '0')

        control = (
            "8"  # Record type code
            "200"  # Service class code
            f"{entry_count:06d}"  # Entry/addenda count
            f"{hash_total}"  # Entry hash total (10 digits, padded)
            f"{int(total_debit * 100):012d}"  # Total debit amount
            f"{int(total_credit * 100):012d}"  # Total credit amount
            f"{batch.company_name:10}"  # Company ID
            f"{' ':19}"  # Filler
            f"{batch.routing_number:8}"  # Originating DFI ID
            f"{1:07d}"  # Batch number
        )
        self.records.append(self._pad_record(control))

    def _add_file_control(self, batches: List[ACHBatch]) -> None:
        """9 - File Control Record"""
        batch_count = len(batches)
        total_records = len(self.records) + 1  # +1 for this record

        total_debit = 0
        total_credit = sum(batch.get_total_amount() for batch in batches)

        # Get hash total and pad to 10 digits
        hash_total = self._calculate_hash(batches).rjust(10, '0')

        control = (
            "9"  # Record type code
            f"{batch_count:06d}"  # Batch count
            f"{total_records:06d}"  # File record count
            f"{hash_total}"  # Hash total (10 digits, padded)
            f"{int(total_debit * 100):012d}"  # Total debit amount
            f"{int(total_credit * 100):012d}"  # Total credit amount
            f"{' ':39}"  # Filler
        )
        self.records.append(self._pad_record(control))

    def _calculate_hash(self, batches: List[ACHBatch]) -> str:
        """Calculate hash total for all batches"""
        total = sum(
            int(batch.routing_number) * len(batch.payments)
            for batch in batches
        )
        return str(total)[-10:]

    def _pad_record(self, record: str) -> str:
        """Pad record to NACHA record length (94 chars)"""
        return record.ljust(self.RECORD_LENGTH)

    def _add_padding(self) -> None:
        """Add filler records to reach block size multiple (10-record blocks)"""
        current_count = len(self.records)
        remainder = current_count % self.BLOCK_SIZE

        if remainder != 0:
            padding_needed = self.BLOCK_SIZE - remainder
            for _ in range(padding_needed):
                # Padding records should be all spaces (94 characters)
                self.records.append(" " * self.RECORD_LENGTH)


class ACHProcessor:
    """
    Manages ACH payment processing workflow
    Creates batches, generates NACHA files, submits to processor
    """

    def __init__(self, processor_api_key: str, sandbox_mode: bool = True):
        """
        Initialize ACH processor

        Args:
            processor_api_key: API key for ACH processor (FIS, Jack Henry, etc.)
            sandbox_mode: Whether to use sandbox environment
        """
        self.api_key = processor_api_key
        self.sandbox_mode = sandbox_mode
        self.processor_url = (
            "https://api-sandbox.example.com/ach"
            if sandbox_mode
            else "https://api.example.com/ach"
        )

    def create_batch(
        self,
        tenant: Tenant,
        payments: List[Payment]
    ) -> ACHBatch:
        """
        Create an ACH batch from payments

        Args:
            tenant: Tenant organization
            payments: List of payments to batch

        Returns:
            ACHBatch object ready for NACHA file generation
        """
        if not tenant.routing_number or not tenant.account_number:
            raise ValueError(f"Tenant {tenant.tenant_id} missing bank details")

        batch = ACHBatch(
            tenant_id=tenant.tenant_id,
            company_name=tenant.company_name,
            routing_number=tenant.routing_number,
            account_number=tenant.account_number,
            effective_date=datetime.utcnow() + timedelta(days=1)
        )

        for payment in payments:
            batch.add_payment(payment)

        logger.info(
            f"Created ACH batch {batch.batch_id} with {batch.get_batch_count()} "
            f"entries totaling ${batch.get_total_amount():.2f}"
        )

        return batch

    def generate_nacha_file(
        self,
        batches: List[ACHBatch],
        originating_bank_routing: str = "021000021"  # Federal Reserve
    ) -> str:
        """
        Generate NACHA format file from batches

        Args:
            batches: List of ACH batches
            originating_bank_routing: Bank routing number

        Returns:
            NACHA format string
        """
        formatter = NACHAFormatter(
            immediate_dest=originating_bank_routing,
            immediate_origin=originating_bank_routing,
            file_id=f"FILE{datetime.utcnow().strftime('%y%m%d%H%M')}"
        )

        nacha_file = formatter.create_file(batches)

        logger.info(
            f"Generated NACHA file with {len(batches)} batch(es), "
            f"total records: {len(formatter.records)}"
        )

        return nacha_file

    def submit_batch(
        self,
        nacha_file: str,
        batch_id: str
    ) -> Tuple[bool, str]:
        """
        Submit NACHA file to ACH processor

        Args:
            nacha_file: NACHA format string
            batch_id: Batch identifier

        Returns:
            (success, confirmation_number or error_message)
        """
        try:
            # TODO: Integrate with actual ACH processor API
            # This is where you would:
            # 1. Call processor API with NACHA file
            # 2. Handle response codes
            # 3. Extract confirmation number
            # 4. Handle errors and retries

            # For now, simulate successful submission
            import hashlib
            confirmation = f"ACH-{batch_id}-{hashlib.md5(nacha_file.encode()).hexdigest()[:8]}"

            logger.info(f"ACH batch submitted: {confirmation}")

            return True, confirmation

        except Exception as e:
            logger.error(f"Error submitting ACH batch: {e}")
            return False, str(e)

    def get_batch_status(
        self,
        confirmation_number: str
    ) -> dict:
        """
        Get status of submitted batch from processor

        Args:
            confirmation_number: Confirmation number from submission

        Returns:
            Status dictionary with settlement details
        """
        # TODO: Query processor API for batch status
        return {
            "confirmation": confirmation_number,
            "status": "processing",  # pending, processing, settled, failed
            "settled_amount": 0,
            "failed_amount": 0,
            "failures": []
        }


print("✓ ACH processor module loaded")
print("  - NACHA format generation")
print("  - ACH batch creation")
print("  - Processor integration framework")
