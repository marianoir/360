import type { PaymentProvider, PaymentStatus, ProviderPayment, WebhookEvent } from "../types.js";
import { adyenRaw, dlocalRaw, ebanxRaw, processoutRaw } from "./fixtures.js";

// One adapter per processor. Each one translates that provider's raw response into the common model.
// They are read-only by design: agents can look, never move money.

const toMinor = (major: number) => Math.round(major * 100);

export class AdyenProvider implements PaymentProvider {
  readonly name = "adyen" as const;
  async getPayment(id: string): Promise<ProviderPayment | null> {
    const r = adyenRaw[id];
    if (!r) return null;
    const hasCapture = r.notifications.some((n) => n.eventCode === "CAPTURE");
    let status: PaymentStatus =
      r.resultCode === "Refused" ? "refused" : r.resultCode === "Cancelled" ? "cancelled" : hasCapture ? "captured" : "authorized";
    if (r.refunded > 0) status = r.refunded >= r.amount.value ? "refunded" : "partially_refunded";
    return {
      processor: this.name, providerPaymentId: r.pspReference, status, rawStatus: r.resultCode,
      amount: r.amount.value, currency: r.amount.currency, method: r.paymentMethod,
      refusalReason: r.refusalReason, refundedAmount: r.refunded, updatedAt: r.eventDate,
    };
  }
  async listWebhookEvents(id: string): Promise<WebhookEvent[]> {
    return (adyenRaw[id]?.notifications ?? []).map((n, i) => ({ eventId: `${id}-${i}`, type: n.eventCode, receivedAt: n.date }));
  }
}

export class ProcessOutProvider implements PaymentProvider {
  readonly name = "processout" as const;
  private static map: Record<string, PaymentStatus> = {
    pending: "pending", "in-review": "pending", authorized: "authorized", completed: "captured",
    failed: "refused", voided: "cancelled", refunded: "refunded", "partially-refunded": "partially_refunded",
    "chargeback-initiated": "chargeback",
  };
  async getPayment(id: string): Promise<ProviderPayment | null> {
    const r = processoutRaw[id];
    if (!r) return null;
    return {
      processor: this.name, providerPaymentId: r.id, status: ProcessOutProvider.map[r.status] ?? "pending", rawStatus: r.status,
      amount: toMinor(Number(r.amount)), currency: r.currency, method: r.payment_type,
      refusalReason: r.error_code, refundedAmount: toMinor(Number(r.refunded_amount)), updatedAt: r.updated_at,
    };
  }
  async listWebhookEvents(id: string): Promise<WebhookEvent[]> {
    return (processoutRaw[id]?.events ?? []).map((e, i) => ({ eventId: `${id}-${i}`, type: e.name, receivedAt: e.created_at }));
  }
}

export class EbanxProvider implements PaymentProvider {
  readonly name = "ebanx" as const;
  private static map: Record<string, PaymentStatus> = { CO: "captured", PE: "pending", OP: "pending", CA: "cancelled" };
  async getPayment(id: string): Promise<ProviderPayment | null> {
    const r = ebanxRaw[id];
    if (!r) return null;
    const refunded = toMinor(r.refunds.reduce((s, x) => s + x.amount_ext, 0));
    const amount = toMinor(r.amount_ext);
    let status = EbanxProvider.map[r.status];
    if (refunded > 0) status = refunded >= amount ? "refunded" : "partially_refunded";
    return {
      processor: this.name, providerPaymentId: r.hash, status, rawStatus: r.status,
      amount, currency: r.currency_ext, method: r.payment_type_code, refundedAmount: refunded, updatedAt: r.open_date,
    };
  }
  async listWebhookEvents(id: string): Promise<WebhookEvent[]> {
    return (ebanxRaw[id]?.notifications ?? []).map((n, i) => ({ eventId: `${id}-${i}`, type: n.operation, receivedAt: n.date }));
  }
}

export class DLocalProvider implements PaymentProvider {
  readonly name = "dlocal" as const;
  private static map: Record<string, PaymentStatus> = {
    PENDING: "pending", AUTHORIZED: "authorized", PAID: "captured", REJECTED: "refused",
    CANCELLED: "cancelled", REFUNDED: "refunded", CHARGEBACK: "chargeback",
  };
  async getPayment(id: string): Promise<ProviderPayment | null> {
    const r = dlocalRaw[id];
    if (!r) return null;
    return {
      processor: this.name, providerPaymentId: r.id, status: DLocalProvider.map[r.status] ?? "pending", rawStatus: r.status,
      amount: toMinor(r.amount), currency: r.currency, method: r.payment_method_id,
      refusalReason: r.status === "REJECTED" ? r.status_detail : undefined,
      refundedAmount: toMinor(r.refunded_amount), updatedAt: r.last_update,
    };
  }
  async listWebhookEvents(id: string): Promise<WebhookEvent[]> {
    return (dlocalRaw[id]?.notifications ?? []).map((n, i) => ({ eventId: `${id}-${i}`, type: n.status, receivedAt: n.date }));
  }
}
