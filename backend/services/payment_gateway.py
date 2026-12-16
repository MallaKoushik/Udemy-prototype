"""
Clean Payment Gateway Abstraction Layer.
Allows swapping SimulatedPaymentGateway with RazorpayGateway in production
without changing order/enrollment application logic.
"""
import uuid
from abc import ABC, abstractmethod
from dataclasses import dataclass
from decimal import Decimal
from django.conf import settings


@dataclass
class PaymentResult:
    success: bool
    status: str  # "success" | "failed" | "pending"
    transaction_ref: str
    gateway: str
    is_simulated: bool
    message: str
    metadata: dict


class BasePaymentGateway(ABC):
    @abstractmethod
    def process_payment(
        self,
        amount: Decimal,
        payment_method: str,
        order_number: str,
        scenario: str = "success",
        extra: dict | None = None,
    ) -> PaymentResult:
        raise NotImplementedError

    @abstractmethod
    def process_refund(self, transaction_ref: str, amount: Decimal) -> dict:
        raise NotImplementedError


class SimulatedPaymentGateway(BasePaymentGateway):
    """Prototype simulated gateway supporting success, failed, and pending scenarios."""

    def process_payment(
        self,
        amount: Decimal,
        payment_method: str,
        order_number: str,
        scenario: str = "success",
        extra: dict | None = None,
    ) -> PaymentResult:
        tx_ref = f"SIM-TXN-{uuid.uuid4().hex[:10].upper()}"
        meta = {
            "order_number": order_number,
            "payment_method": payment_method,
            "scenario": scenario,
            "note": "Simulated prototype transaction — no real funds charged.",
        }
        if extra:
            meta.update(extra)

        if scenario == "failed":
            return PaymentResult(
                success=False,
                status="failed",
                transaction_ref=tx_ref,
                gateway="SIMULATED_GATEWAY",
                is_simulated=True,
                message="Simulated payment declined by demo bank gateway.",
                metadata=meta,
            )
        if scenario == "pending":
            return PaymentResult(
                success=False,
                status="pending",
                transaction_ref=tx_ref,
                gateway="SIMULATED_GATEWAY",
                is_simulated=True,
                message="Simulated payment awaiting confirmation.",
                metadata=meta,
            )
        return PaymentResult(
            success=True,
            status="success",
            transaction_ref=tx_ref,
            gateway="SIMULATED_GATEWAY",
            is_simulated=True,
            message="Simulated payment completed successfully.",
            metadata=meta,
        )

    def process_refund(self, transaction_ref: str, amount: Decimal) -> dict:
        return {
            "success": True,
            "refund_ref": f"SIM-RFD-{uuid.uuid4().hex[:10].upper()}",
            "original_transaction_ref": transaction_ref,
            "amount": str(amount),
            "is_simulated": True,
        }


class RazorpayGatewayAdapter(BasePaymentGateway):
    """Placeholder adapter showing future Razorpay integration contract."""

    def process_payment(self, amount, payment_method, order_number, scenario="success", extra=None):
        raise NotImplementedError("Configure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET for live payments.")

    def process_refund(self, transaction_ref, amount):
        raise NotImplementedError("Configure Razorpay credentials for live refunds.")


def get_payment_gateway() -> BasePaymentGateway:
    provider = getattr(settings, "PAYMENT_GATEWAY_PROVIDER", "simulated")
    if provider == "razorpay":
        return RazorpayGatewayAdapter()
    return SimulatedPaymentGateway()
