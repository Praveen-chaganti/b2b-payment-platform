"""
tests/test_settlement.py
Integration tests for payment settlement and network submission
"""

import pytest
from unittest.mock import Mock, patch, MagicMock
from datetime import datetime, timedelta
from sqlalchemy.orm import Session

from app.db.models import (
    Payment, PaymentStatus, PaymentType, PaymentStatusHistory,
    Tenant, Account, User
)
from app.services.settlement_service import SettlementService
from app.db.crud import PaymentCRUD


@pytest.fixture
def mock_db():
    """Create a mock database session"""
    db = Mock(spec=Session)
    db.query = Mock()
    db.add = Mock()
    db.commit = Mock()
    db.rollback = Mock()
    return db


@pytest.fixture
def sample_tenant():
    """Create a sample tenant for testing"""
    tenant = Mock(spec=Tenant)
    tenant.tenant_id = "tenant_123"
    tenant.company_name = "Test Company"
    tenant.routing_number = "021000021"
    tenant.account_number = "123456789"
    return tenant


@pytest.fixture
def sample_ach_payment(sample_tenant):
    """Create a sample ACH payment"""
    payer_account = Mock()
    payer_account.balance = 10000
    payer_account.available_balance = 10000

    payment = Mock(spec=Payment)
    payment.transaction_id = "txn_ach_001"
    payment.tenant_id = "tenant_123"
    payment.tenant = sample_tenant
    payment.payment_type = PaymentType.ACH
    payment.status = PaymentStatus.PROCESSING
    payment.amount = 1000.00
    payment.currency = "USD"
    payment.payer_name = "Payer Corp"
    payment.payer_routing = "021000021"
    payment.payer_account = payer_account
    payment.payee_name = "Payee Inc"
    payment.payee_routing = "031000503"
    payment.payee_account = "456789123"
    payment.description = "Payment for services"
    payment.compliance_status = None
    payment.risk_level = None
    payment.fraud_score = 10
    payment.network_reference = None
    payment.settlement_date = None
    payment.failure_reason = None
    return payment


@pytest.fixture
def sample_wire_payment(sample_tenant):
    """Create a sample Wire payment"""
    payer_account = Mock()
    payer_account.balance = 100000
    payer_account.available_balance = 100000

    payment = Mock(spec=Payment)
    payment.transaction_id = "txn_wire_001"
    payment.tenant_id = "tenant_123"
    payment.tenant = sample_tenant
    payment.payment_type = PaymentType.WIRE
    payment.status = PaymentStatus.PROCESSING
    payment.amount = 50000.00
    payment.currency = "USD"
    payment.payer_name = "Payer Corp"
    payment.payer_routing = "021000021"
    payment.payer_account = payer_account
    payment.payee_name = "Payee Inc"
    payment.payee_routing = "031000503"
    payment.payee_account = "456789123"
    payment.payee_country = "US"
    payment.description = "Wire transfer"
    payment.compliance_status = None
    payment.risk_level = None
    payment.fraud_score = 5
    payment.network_reference = None
    payment.settlement_date = None
    payment.failure_reason = None
    return payment


@pytest.fixture
def sample_swift_payment(sample_tenant):
    """Create a sample SWIFT international payment"""
    payer_account = Mock()
    payer_account.balance = 100000
    payer_account.available_balance = 100000

    payment = Mock(spec=Payment)
    payment.transaction_id = "txn_swift_001"
    payment.tenant_id = "tenant_123"
    payment.tenant = sample_tenant
    payment.payment_type = PaymentType.SWIFT
    payment.status = PaymentStatus.PROCESSING
    payment.amount = 25000.00
    payment.currency = "EUR"
    payment.payer_name = "Payer Corp"
    payment.payer_routing = "021000021"
    payment.payer_account = payer_account
    payment.payee_name = "Payee GmbH"
    payment.payee_country = "DE"
    payment.payee_iban = "DE89370400440532013000"
    payment.payee_swift_code = "DEUTDEDD"
    payment.description = "International payment"
    payment.compliance_status = None
    payment.risk_level = None
    payment.fraud_score = 8
    payment.network_reference = None
    payment.settlement_date = None
    payment.failure_reason = None
    return payment


class TestPaymentSettlement:
    """Tests for payment settlement workflow"""

    def test_process_payment_success_ach(self, mock_db, sample_ach_payment):
        """Test successful ACH payment processing"""
        # Mock PaymentCRUD.get_by_id
        with patch('app.services.settlement_service.PaymentCRUD.get_by_id') as mock_get:
            mock_get.return_value = sample_ach_payment

            # Mock the ACH submission
            with patch('app.services.settlement_service.SettlementService._submit_ach') as mock_submit:
                mock_submit.return_value = (True, "ACH-REF-12345")

                # Mock compliance and fraud checks
                with patch.object(SettlementService, '_run_compliance_check', return_value=True):
                    with patch.object(SettlementService, '_run_fraud_analysis', return_value=True):
                        success, message = SettlementService.process_payment(
                            mock_db, "tenant_123", "txn_ach_001"
                        )

        assert success is True
        assert "settled successfully" in message
        assert sample_ach_payment.status == PaymentStatus.SETTLED
        assert sample_ach_payment.network_reference == "ACH-REF-12345"
        assert sample_ach_payment.settlement_date is not None

    def test_process_payment_success_wire(self, mock_db, sample_wire_payment):
        """Test successful Wire payment processing"""
        with patch('app.services.settlement_service.PaymentCRUD.get_by_id') as mock_get:
            mock_get.return_value = sample_wire_payment

            with patch('app.services.settlement_service.SettlementService._submit_wire') as mock_submit:
                mock_submit.return_value = (True, "WIRE-FED-98765")

                with patch.object(SettlementService, '_run_compliance_check', return_value=True):
                    with patch.object(SettlementService, '_run_fraud_analysis', return_value=True):
                        success, message = SettlementService.process_payment(
                            mock_db, "tenant_123", "txn_wire_001"
                        )

        assert success is True
        assert sample_wire_payment.status == PaymentStatus.SETTLED
        assert sample_wire_payment.network_reference == "WIRE-FED-98765"

    def test_process_payment_success_swift(self, mock_db, sample_swift_payment):
        """Test successful SWIFT international payment processing"""
        with patch('app.services.settlement_service.PaymentCRUD.get_by_id') as mock_get:
            mock_get.return_value = sample_swift_payment

            with patch('app.services.settlement_service.SettlementService._submit_swift') as mock_submit:
                mock_submit.return_value = (True, "SWIFT-MT103-56789")

                with patch.object(SettlementService, '_run_compliance_check', return_value=True):
                    with patch.object(SettlementService, '_run_fraud_analysis', return_value=True):
                        success, message = SettlementService.process_payment(
                            mock_db, "tenant_123", "txn_swift_001"
                        )

        assert success is True
        assert sample_swift_payment.status == PaymentStatus.SETTLED

    def test_process_payment_not_found(self, mock_db):
        """Test processing non-existent payment"""
        with patch('app.services.settlement_service.PaymentCRUD.get_by_id') as mock_get:
            mock_get.return_value = None

            success, message = SettlementService.process_payment(
                mock_db, "tenant_123", "txn_nonexistent"
            )

        assert success is False
        assert "not found" in message

    def test_process_payment_invalid_status(self, mock_db, sample_ach_payment):
        """Test processing payment with invalid status"""
        sample_ach_payment.status = PaymentStatus.FAILED

        with patch('app.services.settlement_service.PaymentCRUD.get_by_id') as mock_get:
            mock_get.return_value = sample_ach_payment

            success, message = SettlementService.process_payment(
                mock_db, "tenant_123", "txn_ach_001"
            )

        assert success is False
        assert "PROCESSING status" in message

    def test_process_payment_compliance_failure(self, mock_db, sample_ach_payment):
        """Test payment failing compliance check"""
        with patch('app.services.settlement_service.PaymentCRUD.get_by_id') as mock_get:
            mock_get.return_value = sample_ach_payment

            with patch.object(SettlementService, '_run_compliance_check', return_value=False):
                success, message = SettlementService.process_payment(
                    mock_db, "tenant_123", "txn_ach_001"
                )

        assert success is False
        assert "Compliance check failed" in message
        assert sample_ach_payment.status == PaymentStatus.FAILED

    def test_process_payment_fraud_failure(self, mock_db, sample_ach_payment):
        """Test payment failing fraud analysis"""
        with patch('app.services.settlement_service.PaymentCRUD.get_by_id') as mock_get:
            mock_get.return_value = sample_ach_payment

            with patch.object(SettlementService, '_run_compliance_check', return_value=True):
                with patch.object(SettlementService, '_run_fraud_analysis', return_value=False):
                    success, message = SettlementService.process_payment(
                        mock_db, "tenant_123", "txn_ach_001"
                    )

        assert success is False
        assert "Fraud analysis failed" in message
        assert sample_ach_payment.status == PaymentStatus.FAILED

    def test_process_payment_network_submission_failure(self, mock_db, sample_ach_payment):
        """Test payment failing at network submission"""
        with patch('app.services.settlement_service.PaymentCRUD.get_by_id') as mock_get:
            mock_get.return_value = sample_ach_payment

            with patch('app.services.settlement_service.SettlementService._submit_ach') as mock_submit:
                mock_submit.return_value = (False, None)

                with patch.object(SettlementService, '_run_compliance_check', return_value=True):
                    with patch.object(SettlementService, '_run_fraud_analysis', return_value=True):
                        success, message = SettlementService.process_payment(
                            mock_db, "tenant_123", "txn_ach_001"
                        )

        assert success is False
        assert "Failed to submit" in message
        assert sample_ach_payment.status == PaymentStatus.FAILED


class TestACHSubmission:
    """Tests for ACH payment submission"""

    def test_submit_ach_success(self, sample_ach_payment):
        """Test successful ACH submission"""
        with patch('app.services.settlement_service.ACHProcessor') as MockProcessor:
            mock_processor = Mock()
            MockProcessor.return_value = mock_processor

            mock_batch = Mock()
            mock_processor.create_batch.return_value = mock_batch
            mock_processor.generate_nacha_file.return_value = "NACHA_FILE_CONTENT"
            mock_processor.submit_batch.return_value = "ACH-CONF-12345"

            success, reference = SettlementService._submit_ach(sample_ach_payment)

            assert success is True
            assert reference == "ACH-CONF-12345"
            mock_processor.create_batch.assert_called_once()
            mock_processor.submit_batch.assert_called_once()

    def test_submit_ach_missing_routing(self, sample_ach_payment):
        """Test ACH submission with missing routing number"""
        sample_ach_payment.payee_routing = None

        success, reference = SettlementService._submit_ach(sample_ach_payment)

        assert success is False
        assert reference is None

    def test_submit_ach_missing_account(self, sample_ach_payment):
        """Test ACH submission with missing account number"""
        sample_ach_payment.payee_account = None

        success, reference = SettlementService._submit_ach(sample_ach_payment)

        assert success is False

    def test_submit_ach_invalid_amount(self, sample_ach_payment):
        """Test ACH submission with invalid amount"""
        sample_ach_payment.amount = 0

        success, reference = SettlementService._submit_ach(sample_ach_payment)

        assert success is False


class TestWireSubmission:
    """Tests for Wire payment submission"""

    def test_submit_fedwire_success(self, sample_wire_payment):
        """Test successful Fedwire submission"""
        with patch('app.services.settlement_service.WireGateway') as MockGateway:
            mock_gateway = Mock()
            MockGateway.return_value = mock_gateway
            mock_gateway.submit_fedwire.return_value = "WIRE-FED-12345"

            success, reference = SettlementService._submit_wire(sample_wire_payment)

            assert success is True
            assert reference == "WIRE-FED-12345"
            mock_gateway.submit_fedwire.assert_called_once()

    def test_submit_swift_success(self, sample_swift_payment):
        """Test successful SWIFT submission"""
        with patch('app.services.settlement_service.WireGateway') as MockGateway:
            mock_gateway = Mock()
            MockGateway.return_value = mock_gateway
            mock_gateway.submit_swift.return_value = "SWIFT-MT103-56789"

            success, reference = SettlementService._submit_wire(sample_swift_payment)

            assert success is True
            assert reference == "SWIFT-MT103-56789"
            mock_gateway.submit_swift.assert_called_once()

    def test_submit_wire_missing_routing_domestic(self, sample_wire_payment):
        """Test Fedwire submission with missing routing"""
        sample_wire_payment.payee_routing = None

        success, reference = SettlementService._submit_wire(sample_wire_payment)

        assert success is False

    def test_submit_swift_missing_iban(self, sample_swift_payment):
        """Test SWIFT submission with missing IBAN"""
        sample_swift_payment.payee_iban = None

        success, reference = SettlementService._submit_wire(sample_swift_payment)

        assert success is False

    def test_submit_swift_missing_swift_code(self, sample_swift_payment):
        """Test SWIFT submission with missing SWIFT code"""
        sample_swift_payment.payee_swift_code = None

        success, reference = SettlementService._submit_wire(sample_swift_payment)

        assert success is False


class TestSettlementStatus:
    """Tests for settlement status retrieval"""

    def test_get_settlement_status_success(self, sample_ach_payment):
        """Test retrieving settlement status"""
        sample_ach_payment.status = PaymentStatus.SETTLED
        sample_ach_payment.settlement_date = datetime.utcnow()
        sample_ach_payment.network_reference = "REF-12345"

        with patch('app.services.settlement_service.PaymentCRUD.get_by_id') as mock_get:
            mock_get.return_value = sample_ach_payment

            status = SettlementService.get_settlement_status(
                Mock(), "tenant_123", "txn_ach_001"
            )

        assert status["transaction_id"] == "txn_ach_001"
        assert status["payment_status"] == "settled"
        assert status["network_reference"] == "REF-12345"

    def test_get_settlement_status_not_found(self):
        """Test retrieving status for non-existent payment"""
        with patch('app.services.settlement_service.PaymentCRUD.get_by_id') as mock_get:
            mock_get.return_value = None

            status = SettlementService.get_settlement_status(
                Mock(), "tenant_123", "txn_nonexistent"
            )

        assert status.get("status") == "error"
        assert "not found" in status.get("message", "")

    def test_get_settlement_status_failed_payment(self, sample_ach_payment):
        """Test retrieving status for failed payment"""
        sample_ach_payment.status = PaymentStatus.FAILED
        sample_ach_payment.failure_reason = "Fraud check failed"

        with patch('app.services.settlement_service.PaymentCRUD.get_by_id') as mock_get:
            mock_get.return_value = sample_ach_payment

            status = SettlementService.get_settlement_status(
                Mock(), "tenant_123", "txn_ach_001"
            )

        assert status["payment_status"] == "failed"
        assert "Fraud check failed" in status["failure_reason"]


class TestComplianceCheck:
    """Tests for compliance checking"""

    def test_compliance_check_passed(self, sample_ach_payment):
        """Test payment passing compliance check"""
        with patch('app.services.settlement_service.random.random', return_value=0.1):
            result = SettlementService._run_compliance_check(Mock(), sample_ach_payment)

        assert result is True
        assert sample_ach_payment.compliance_status == "passed"

    def test_compliance_check_failed(self, sample_ach_payment):
        """Test payment failing compliance check"""
        with patch('app.services.settlement_service.random.random', return_value=0.02):
            result = SettlementService._run_compliance_check(Mock(), sample_ach_payment)

        assert result is False
        assert sample_ach_payment.compliance_status == "failed"


class TestFraudAnalysis:
    """Tests for fraud analysis"""

    def test_fraud_analysis_low_risk(self, sample_ach_payment):
        """Test payment with low fraud score"""
        sample_ach_payment.fraud_score = 10

        result = SettlementService._run_fraud_analysis(Mock(), sample_ach_payment)

        assert result is True
        assert sample_ach_payment.risk_level == "low"

    def test_fraud_analysis_medium_risk(self, sample_ach_payment):
        """Test payment with medium fraud score"""
        sample_ach_payment.fraud_score = 50

        result = SettlementService._run_fraud_analysis(Mock(), sample_ach_payment)

        assert result is True
        assert sample_ach_payment.risk_level == "medium"

    def test_fraud_analysis_high_risk(self, sample_ach_payment):
        """Test payment with high fraud score"""
        sample_ach_payment.fraud_score = 85

        result = SettlementService._run_fraud_analysis(Mock(), sample_ach_payment)

        assert result is False
        assert sample_ach_payment.risk_level == "high"


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
