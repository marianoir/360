// Common, provider-agnostic model. Every adapter maps its own vocabulary into these types,
// so agents and the diagnosis logic never need to know how each PSP names things.

export type ProcessorName = "adyen" | "processout" | "ebanx" | "dlocal";

export type PaymentStatus =
  | "pending"
  | "authorized"
  | "captured"
  | "refused"
  | "cancelled"
  | "refunded"
  | "partially_refunded"
  | "chargeback";

export interface ProviderPayment {
  processor: ProcessorName;
  providerPaymentId: string;
  status: PaymentStatus;
  /** Raw status exactly as the provider returns it, kept for transparency. */
  rawStatus: string;
  amount: number; // minor units (cents)
  currency: string;
  method: string;
  refusalReason?: string;
  refundedAmount: number; // minor units
  updatedAt: string; // ISO
}

export interface WebhookEvent {
  eventId: string;
  type: string;
  receivedAt: string; // ISO
}

/** A row of the internal payments table. `processor_name` decides which adapter is used. */
export interface InternalPayment {
  payment_ref: string;
  booking_ref: string;
  processor_name: string;
  processor_payment_id: string;
  method: string;
  country: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  refunded_amount: number;
  created_at: string;
  last_webhook_at: string | null;
}

export interface PaymentProvider {
  readonly name: ProcessorName;
  getPayment(providerPaymentId: string): Promise<ProviderPayment | null>;
  listWebhookEvents(providerPaymentId: string): Promise<WebhookEvent[]>;
}
