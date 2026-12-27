import type { InternalPayment, PaymentStatus, ProviderPayment, WebhookEvent } from "./types.js";

// Business rules that compare "what we think happened" (internal DB) with "what the processor says".
// They are written so the output is understandable by non-technical colleagues, not just engineers.

export type Severity = "ok" | "info" | "warning" | "critical";

export interface Finding {
  code: string;
  severity: Severity;
  message: string; // plain language
  suggestedAction?: string;
}

export interface Diagnosis {
  paymentRef: string;
  bookingRef: string;
  processor: string;
  overall: Severity;
  summary: string;
  findings: Finding[];
  internal: InternalPayment;
  provider: ProviderPayment | null;
  webhooks: WebhookEvent[];
}

const STALE_PENDING_HOURS = 24;

export const STATUS_EXPLANATIONS: Record<PaymentStatus, string> = {
  pending: "The payment has started but is not confirmed yet. The customer may still be paying (e.g. PIX, boleto, OXXO) or the processor is reviewing it.",
  authorized: "The bank approved the payment and the money is reserved, but it has not been collected (captured) yet.",
  captured: "The payment is complete: the money has been collected.",
  refused: "The payment was declined, usually by the customer's bank. No money was taken.",
  cancelled: "The payment was cancelled or expired before being completed. No money was taken.",
  refunded: "The full amount was returned to the customer.",
  partially_refunded: "Part of the amount was returned to the customer.",
  chargeback: "The customer disputed the payment with their bank. The money may be pulled back unless the dispute is won.",
};

const SEVERITY_ORDER: Severity[] = ["ok", "info", "warning", "critical"];
const worst = (a: Severity, b: Severity) => (SEVERITY_ORDER.indexOf(a) >= SEVERITY_ORDER.indexOf(b) ? a : b);

const fmt = (minor: number, currency: string) => `${(minor / 100).toFixed(2)} ${currency}`;

export function diagnose(
  internal: InternalPayment,
  provider: ProviderPayment | null,
  webhooks: WebhookEvent[],
  now: Date = new Date(),
): Diagnosis {
  const findings: Finding[] = [];

  if (!provider) {
    findings.push({
      code: "NOT_FOUND_AT_PROCESSOR",
      severity: "critical",
      message: `${internal.processor_name} has no payment with id ${internal.processor_payment_id}.`,
      suggestedAction: "Check the processor id stored for this payment, or whether it was created in another account/environment.",
    });
  } else {
    if (provider.status !== internal.status) {
      const moneyMoved = ["captured", "refunded", "partially_refunded", "chargeback"].includes(provider.status);
      findings.push({
        code: "STATUS_MISMATCH",
        severity: moneyMoved ? "critical" : "warning",
        message: `Our records say "${internal.status}" but ${provider.processor} says "${provider.status}" (raw: ${provider.rawStatus}).`,
        suggestedAction: provider.status === "captured" && internal.status === "pending"
          ? "The customer has paid. Confirm the booking and replay the missing webhook."
          : provider.status === "refunded" || provider.status === "partially_refunded"
            ? "A refund happened at the processor. Update the booking and accounting records."
            : "Sync the internal status with the processor and check why the update was missed.",
      });
    }

    if (provider.amount !== internal.amount || provider.currency !== internal.currency) {
      findings.push({
        code: "AMOUNT_MISMATCH",
        severity: "critical",
        message: `Amount differs: we have ${fmt(internal.amount, internal.currency)}, ${provider.processor} has ${fmt(provider.amount, provider.currency)}.`,
        suggestedAction: "Escalate to payments engineering: possible currency conversion or rounding bug.",
      });
    }

    if (provider.refundedAmount !== internal.refunded_amount) {
      findings.push({
        code: "REFUND_MISMATCH",
        severity: "warning",
        message: `Refunded amount differs: we have ${fmt(internal.refunded_amount, internal.currency)}, ${provider.processor} has ${fmt(provider.refundedAmount, provider.currency)}.`,
        suggestedAction: "Update the refund in our records so finance reports match the processor.",
      });
    }

    if (provider.status === "refused" && provider.refusalReason) {
      findings.push({
        code: "REFUSED",
        severity: "info",
        message: `Declined by the processor/bank. Reason: "${provider.refusalReason}".`,
        suggestedAction: "Nothing to fix on our side. The customer can retry with another card or method.",
      });
    }

    const lastProviderEvent = webhooks.at(-1);
    if (!internal.last_webhook_at && lastProviderEvent) {
      findings.push({
        code: "WEBHOOK_NOT_RECEIVED",
        severity: "warning",
        message: `${provider.processor} sent "${lastProviderEvent.type}" at ${lastProviderEvent.receivedAt}, but we never recorded it.`,
        suggestedAction: "Check the webhook endpoint logs and replay the event.",
      });
    }
    if (webhooks.length === 0 && provider.status !== "pending") {
      findings.push({
        code: "NO_WEBHOOKS_AT_PROCESSOR",
        severity: "warning",
        message: `${provider.processor} shows no notifications for this payment even though its status is "${provider.status}".`,
        suggestedAction: "Check the webhook configuration for this processor account.",
      });
    }

    if (provider.status === "pending") {
      const hours = (now.getTime() - new Date(internal.created_at).getTime()) / 36e5;
      if (hours > STALE_PENDING_HOURS) {
        findings.push({
          code: "STALE_PENDING",
          severity: "warning",
          message: `Still pending after ${Math.floor(hours)} hours (raw status: ${provider.rawStatus}).`,
          suggestedAction: "Contact the processor about the review, or cancel and ask the customer to pay again.",
        });
      }
    }
  }

  const overall = findings.reduce<Severity>((acc, f) => worst(acc, f.severity), "ok");
  const status = provider?.status ?? internal.status;
  const summary = findings.some((f) => f.severity === "critical" || f.severity === "warning")
    ? `Needs attention: ${findings.filter((f) => f.severity === "critical" || f.severity === "warning").map((f) => f.code).join(", ")}.`
    : `All consistent. ${STATUS_EXPLANATIONS[status]}`;

  return {
    paymentRef: internal.payment_ref, bookingRef: internal.booking_ref, processor: internal.processor_name,
    overall, summary, findings, internal, provider, webhooks,
  };
}
