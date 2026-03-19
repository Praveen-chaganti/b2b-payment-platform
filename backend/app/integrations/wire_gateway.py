"""
app/integrations/wire_gateway.py
Wire transfer processing integration
Supports Fedwire (domestic) and SWIFT (international)
"""

from typing import Tuple, Optional, Dict
from enum import Enum
import logging
from datetime import datetime
import uuid

from app.db.models import Payment

logger = logging.getLogger(__name__)


class WireType(Enum):
    """Wire transfer types"""
    FEDWIRE = "fedwire"      # Domestic wire via Federal Reserve
    SWIFT = "swift"          # International wire via SWIFT network


class WireValidator:
    """Validates wire transfer requirements"""

    @staticmethod
    def validate_domestic_wire(payment: Payment) -> Tuple[bool, str]:
        """
        Validate domestic wire requirements

        Args:
            payment: Payment object

        Returns:
            (is_valid, error_message)
        """
        if not payment.payee_routing:
            return False, "Payee routing number required for wire transfer"

        if not payment.payee_account:
            return False, "Payee account number required for wire transfer"

        if not payment.payee_name:
            return False, "Payee name required for wire transfer"

        if payment.amount <= 0:
            return False, "Wire amount must be greater than zero"

        if payment.amount > 999999.99:
            return False, "Wire amount exceeds maximum limit"

        # Validate routing number format (9 digits)
        if not payment.payee_routing.isdigit() or len(payment.payee_routing) != 9:
            return False, "Invalid routing number format (must be 9 digits)"

        return True, ""

    @staticmethod
    def validate_swift_wire(payment: Payment) -> Tuple[bool, str]:
        """
        Validate international SWIFT wire requirements

        Args:
            payment: Payment object

        Returns:
            (is_valid, error_message)
        """
        if not payment.payee_iban:
            return False, "IBAN required for international wire"

        if not payment.payee_swift_code:
            return False, "SWIFT code required for international wire"

        if not payment.payee_name:
            return False, "Payee name required for international wire"

        if payment.amount <= 0:
            return False, "Wire amount must be greater than zero"

        # Validate IBAN format (15-34 characters, alphanumeric)
        if not (15 <= len(payment.payee_iban) <= 34) or not payment.payee_iban.isalnum():
            return False, "Invalid IBAN format"

        # Validate SWIFT code format (8 or 11 characters)
        if not (8 <= len(payment.payee_swift_code) <= 11) or not payment.payee_swift_code.isalnum():
            return False, "Invalid SWIFT code format"

        if not payment.payee_bank_name:
            return False, "Beneficiary bank name required for international wire"

        return True, ""


class FedwireFormatter:
    """Formats wire transfers for Fedwire submission"""

    def format_wire_message(self, payment: Payment) -> str:
        """
        Format wire transfer message for Fedwire

        Args:
            payment: Payment object

        Returns:
            Fedwire format string
        """
        now = datetime.utcnow()

        # CHIPS message format (simplified)
        message = {
            "sending_bank": payment.account.routing_number,
            "receiving_bank": payment.payee_routing,
            "sender_reference": payment.transaction_id,
            "amount": f"{int(payment.amount * 100):010d}",
            "currency": payment.currency or "USD",
            "value_date": now.strftime("%Y%m%d"),
            "beneficiary_account": payment.payee_account,
            "beneficiary_name": payment.payee_name,
            "purpose": "TRANSFER",
        }

        # Additional details for beneficiary bank notification
        if payment.payment_description:
            message["description"] = payment.payment_description

        logger.info(f"Formatted Fedwire message for {payment.transaction_id}")
        return str(message)

    def get_settlement_date(self) -> str:
        """
        Get settlement date for Fedwire transfer
        Fedwire typically settles same day before 5 PM ET

        Returns:
            Settlement date as YYYYMMDD
        """
        now = datetime.utcnow()
        # Same day settlement if before cutoff
        return now.strftime("%Y%m%d")


class SWIFTFormatter:
    """Formats wire transfers for SWIFT/international submission"""

    def format_swift_message(self, payment: Payment) -> str:
        """
        Format wire transfer message for SWIFT

        Args:
            payment: Payment object

        Returns:
            SWIFT message format (MT103)
        """
        now = datetime.utcnow()

        # SWIFT MT103 format (simplified)
        # Tag 20: Transaction Reference Number
        # Tag 32A: Value Date, Currency Code, Amount
        # Tag 50A: Ordering Customer
        # Tag 53A: Sending Bank
        # Tag 57A: Account With Bank
        # Tag 59: Beneficiary Customer
        # Tag 70: Remittance Information
        # Tag 71A: Details of Charges

        swift_message = f"""
:20:{payment.transaction_id}
:23B:CRED
:32A:{now.strftime('%y%m%d')}{payment.currency or 'USD'}{int(payment.amount * 100):012d}
:50A:/ACCT
{payment.account.account_number}
{payment.account.account_holder}
:53A:/{payment.account.routing_number}
:57A:/{payment.payee_swift_code}
:59:/{payment.payee_iban}
{payment.payee_name}
:70:{"REMI" if payment.payment_description else "OTHR"}
{payment.payment_description or "Wire Transfer"}
:71A:SHA
"""
        logger.info(f"Formatted SWIFT message for {payment.transaction_id}")
        return swift_message.strip()

    def get_settlement_date(self) -> str:
        """
        Get settlement date for SWIFT transfer
        SWIFT typically takes 2-3 business days

        Returns:
            Settlement date as YYYYMMDD
        """
        from datetime import timedelta, datetime

        now = datetime.utcnow()
        settlement = now + timedelta(days=3)

        return settlement.strftime("%Y%m%d")


class FedwireGateway:
    """Manages Fedwire (domestic wire) integration"""

    def __init__(self, api_key: str, sandbox_mode: bool = True):
        """
        Initialize Fedwire gateway

        Args:
            api_key: API key for Fedwire processor
            sandbox_mode: Whether to use sandbox
        """
        self.api_key = api_key
        self.sandbox_mode = sandbox_mode
        self.base_url = (
            "https://api-sandbox.fedwire.example.com"
            if sandbox_mode
            else "https://api.fedwire.example.com"
        )
        self.formatter = FedwireFormatter()

    def submit_wire(self, payment: Payment) -> Tuple[bool, Optional[str]]:
        """
        Submit domestic wire transfer to Fedwire

        Args:
            payment: Payment object

        Returns:
            (success, confirmation_number_or_error)
        """
        # Validate wire requirements
        is_valid, error = WireValidator.validate_domestic_wire(payment)
        if not is_valid:
            logger.error(f"Wire validation failed: {error}")
            return False, error

        try:
            # TODO: Submit to actual Fedwire API
            # 1. Format message
            # 2. Authenticate with processor
            # 3. Submit wire
            # 4. Get confirmation number
            # 5. Handle errors

            message = self.formatter.format_wire_message(payment)
            settlement_date = self.formatter.get_settlement_date()

            # Simulate successful submission
            confirmation = f"FEDWIRE-{payment.transaction_id[:8]}-{uuid.uuid4().hex[:8]}"

            logger.info(
                f"Fedwire submitted: {confirmation}, "
                f"Amount: ${payment.amount}, "
                f"Settlement: {settlement_date}"
            )

            return True, confirmation

        except Exception as e:
            logger.error(f"Fedwire submission error: {e}")
            return False, str(e)

    def get_wire_status(self, confirmation_number: str) -> Dict:
        """
        Get status of submitted wire transfer

        Args:
            confirmation_number: Fedwire confirmation number

        Returns:
            Status dictionary
        """
        # TODO: Query Fedwire API for status
        return {
            "confirmation": confirmation_number,
            "status": "processing",  # submitted, processing, settled, failed
            "amount": 0,
            "settlement_date": "",
            "error": None
        }


class SWIFTGateway:
    """Manages SWIFT (international wire) integration"""

    def __init__(self, api_key: str, sandbox_mode: bool = True):
        """
        Initialize SWIFT gateway

        Args:
            api_key: API key for SWIFT provider
            sandbox_mode: Whether to use sandbox
        """
        self.api_key = api_key
        self.sandbox_mode = sandbox_mode
        self.base_url = (
            "https://api-sandbox.swift.example.com"
            if sandbox_mode
            else "https://api.swift.example.com"
        )
        self.formatter = SWIFTFormatter()

    def submit_wire(self, payment: Payment) -> Tuple[bool, Optional[str]]:
        """
        Submit international wire transfer via SWIFT

        Args:
            payment: Payment object

        Returns:
            (success, confirmation_number_or_error)
        """
        # Validate SWIFT requirements
        is_valid, error = WireValidator.validate_swift_wire(payment)
        if not is_valid:
            logger.error(f"SWIFT validation failed: {error}")
            return False, error

        try:
            # TODO: Submit to actual SWIFT network
            # 1. Format MT103 message
            # 2. Authenticate with correspondent bank
            # 3. Submit via SWIFT network
            # 4. Get UETR (Unique End-to-End Transaction Reference)
            # 5. Handle rejections

            message = self.formatter.format_swift_message(payment)
            settlement_date = self.formatter.get_settlement_date()

            # Simulate successful submission
            uetr = f"SWIFT-{uuid.uuid4().hex[:16]}"

            logger.info(
                f"SWIFT submitted: {uetr}, "
                f"Amount: {payment.currency or 'USD'} {payment.amount}, "
                f"Settlement: {settlement_date}, "
                f"Destination: {payment.payee_country}"
            )

            return True, uetr

        except Exception as e:
            logger.error(f"SWIFT submission error: {e}")
            return False, str(e)

    def get_wire_status(self, uetr: str) -> Dict:
        """
        Get status of submitted SWIFT wire transfer

        Args:
            uetr: SWIFT Unique End-to-End Transaction Reference

        Returns:
            Status dictionary
        """
        # TODO: Query SWIFT network or correspondent bank for status
        return {
            "uetr": uetr,
            "status": "processing",  # submitted, processing, settled, failed
            "amount": 0,
            "currency": "USD",
            "settlement_date": "",
            "error": None
        }


class WireGateway:
    """
    Unified wire transfer gateway
    Routes to Fedwire or SWIFT based on payment type
    """

    def __init__(self, fedwire_api_key: str, swift_api_key: str, sandbox_mode: bool = True):
        """
        Initialize wire gateway

        Args:
            fedwire_api_key: Fedwire API key
            swift_api_key: SWIFT API key
            sandbox_mode: Whether to use sandbox
        """
        self.fedwire = FedwireGateway(fedwire_api_key, sandbox_mode)
        self.swift = SWIFTGateway(swift_api_key, sandbox_mode)

    def submit_wire(self, payment: Payment) -> Tuple[bool, Optional[str]]:
        """
        Submit wire transfer (routes to Fedwire or SWIFT)

        Args:
            payment: Payment object

        Returns:
            (success, confirmation_or_uetr_or_error)
        """
        # Determine if domestic or international
        if payment.payee_country and payment.payee_country != "US":
            logger.info(f"Routing wire to SWIFT for {payment.payee_country}")
            return self.swift.submit_wire(payment)
        else:
            logger.info("Routing wire to Fedwire (domestic)")
            return self.fedwire.submit_wire(payment)

    def get_wire_status(self, reference: str, wire_type: WireType = WireType.FEDWIRE) -> Dict:
        """
        Get wire status

        Args:
            reference: Confirmation number or UETR
            wire_type: Type of wire (Fedwire or SWIFT)

        Returns:
            Status dictionary
        """
        if wire_type == WireType.SWIFT:
            return self.swift.get_wire_status(reference)
        else:
            return self.fedwire.get_wire_status(reference)


print("✓ Wire gateway module loaded")
print("  - Fedwire integration (domestic)")
print("  - SWIFT integration (international)")
print("  - Wire validation and formatting")
