// Mock provider responses. Each provider uses its own raw shape and status vocabulary on purpose,
// to show why an adapter layer is needed. In a real setup these would be HTTP calls to each PSP API.

export const adyenRaw: Record<string, { pspReference: string; resultCode: string; refusalReason?: string; amount: { value: number; currency: string }; paymentMethod: string; refunded: number; eventDate: string; notifications: { eventCode: string; date: string }[] }> = {
  "ADY-8821": { pspReference: "ADY-8821", resultCode: "Authorised", amount: { value: 12900, currency: "EUR" }, paymentMethod: "visa", refunded: 0, eventDate: "2026-12-20T10:02:11Z", notifications: [{ eventCode: "AUTHORISATION", date: "2026-12-20T10:02:12Z" }, { eventCode: "CAPTURE", date: "2026-12-20T10:05:40Z" }] },
  "ADY-9034": { pspReference: "ADY-9034", resultCode: "Refused", refusalReason: "Not enough balance", amount: { value: 4500, currency: "EUR" }, paymentMethod: "mc", refunded: 0, eventDate: "2026-12-21T18:44:03Z", notifications: [{ eventCode: "AUTHORISATION", date: "2026-12-21T18:44:04Z" }] },
  "ADY-9110": { pspReference: "ADY-9110", resultCode: "Authorised", amount: { value: 8800, currency: "EUR" }, paymentMethod: "applepay", refunded: 8800, eventDate: "2026-12-22T09:10:00Z", notifications: [{ eventCode: "AUTHORISATION", date: "2026-12-22T09:10:01Z" }, { eventCode: "REFUND", date: "2026-12-23T11:00:00Z" }] },
};

export const processoutRaw: Record<string, { id: string; status: string; error_code?: string; amount: string; currency: string; payment_type: string; refunded_amount: string; updated_at: string; events: { name: string; created_at: string }[] }> = {
  "tr_PO7781": { id: "tr_PO7781", status: "completed", amount: "210.00", currency: "USD", payment_type: "card", refunded_amount: "0.00", updated_at: "2026-12-19T14:22:10Z", events: [{ name: "transaction.captured", created_at: "2026-12-19T14:22:11Z" }] },
  "tr_PO7802": { id: "tr_PO7802", status: "failed", error_code: "card.declined", amount: "64.50", currency: "USD", payment_type: "card", refunded_amount: "0.00", updated_at: "2026-12-22T21:03:55Z", events: [{ name: "transaction.failed", created_at: "2026-12-22T21:03:56Z" }] },
  "tr_PO7840": { id: "tr_PO7840", status: "in-review", amount: "99.00", currency: "USD", payment_type: "card", refunded_amount: "0.00", updated_at: "2026-12-24T08:00:00Z", events: [] },
};

export const ebanxRaw: Record<string, { hash: string; status: "CO" | "PE" | "OP" | "CA"; amount_ext: number; currency_ext: string; payment_type_code: string; refunds: { amount_ext: number }[]; open_date: string; notifications: { operation: string; date: string }[] }> = {
  "EBX-5f2a": { hash: "EBX-5f2a", status: "CO", amount_ext: 350.0, currency_ext: "BRL", payment_type_code: "pix", refunds: [], open_date: "2026-12-20T13:00:00Z", notifications: [{ operation: "payment_status_change", date: "2026-12-20T13:01:30Z" }] },
  "EBX-6b91": { hash: "EBX-6b91", status: "CO", amount_ext: 180.0, currency_ext: "BRL", payment_type_code: "pix", refunds: [], open_date: "2026-12-23T16:40:00Z", notifications: [] },
  "EBX-7c03": { hash: "EBX-7c03", status: "CA", amount_ext: 95.0, currency_ext: "BRL", payment_type_code: "boleto", refunds: [], open_date: "2026-12-18T10:00:00Z", notifications: [{ operation: "payment_status_change", date: "2026-12-21T00:00:05Z" }] },
};

export const dlocalRaw: Record<string, { id: string; status: string; status_detail: string; amount: number; currency: string; payment_method_id: string; refunded_amount: number; last_update: string; notifications: { status: string; date: string }[] }> = {
  "D-MX-4410": { id: "D-MX-4410", status: "PAID", status_detail: "The payment was paid", amount: 1450.0, currency: "MXN", payment_method_id: "OX", refunded_amount: 0, last_update: "2026-12-21T12:30:00Z", notifications: [{ status: "PAID", date: "2026-12-21T12:30:02Z" }] },
  "D-CO-4521": { id: "D-CO-4521", status: "REJECTED", status_detail: "Insufficient funds", amount: 320000, currency: "COP", payment_method_id: "CARD", refunded_amount: 0, last_update: "2026-12-22T17:15:00Z", notifications: [{ status: "REJECTED", date: "2026-12-22T17:15:01Z" }] },
};
