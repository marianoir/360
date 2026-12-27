import { DatabaseSync } from "node:sqlite";
import type { InternalPayment } from "../types.js";

// Stand-in for the company's own payments database. In production this would be a read-only
// connection (a replica or a restricted user). Here it is an in-memory SQLite with seed data.

const SEED: InternalPayment[] = [
  { payment_ref: "PAY-1001", booking_ref: "BK-55001", processor_name: "Adyen", processor_payment_id: "ADY-8821", method: "card", country: "ES", amount: 12900, currency: "EUR", status: "captured", refunded_amount: 0, created_at: "2026-12-20T10:02:00Z", last_webhook_at: "2026-12-20T10:05:40Z" },
  { payment_ref: "PAY-1002", booking_ref: "BK-55002", processor_name: "adyen", processor_payment_id: "ADY-9034", method: "card", country: "ES", amount: 4500, currency: "EUR", status: "refused", refunded_amount: 0, created_at: "2026-12-21T18:44:00Z", last_webhook_at: "2026-12-21T18:44:04Z" },
  // Refunded at the provider, but the internal row was never updated:
  { payment_ref: "PAY-1003", booking_ref: "BK-55003", processor_name: "ADYEN", processor_payment_id: "ADY-9110", method: "applepay", country: "FR", amount: 8800, currency: "EUR", status: "captured", refunded_amount: 0, created_at: "2026-12-22T09:10:00Z", last_webhook_at: "2026-12-22T09:10:01Z" },
  { payment_ref: "PAY-1004", booking_ref: "BK-55004", processor_name: "processout", processor_payment_id: "tr_PO7781", method: "card", country: "US", amount: 21000, currency: "USD", status: "captured", refunded_amount: 0, created_at: "2026-12-19T14:22:00Z", last_webhook_at: "2026-12-19T14:22:11Z" },
  { payment_ref: "PAY-1005", booking_ref: "BK-55005", processor_name: "ProcessOut", processor_payment_id: "tr_PO7802", method: "card", country: "AR", amount: 6450, currency: "USD", status: "refused", refunded_amount: 0, created_at: "2026-12-22T21:03:50Z", last_webhook_at: "2026-12-22T21:03:56Z" },
  // Stuck in review at the provider, no webhook yet:
  { payment_ref: "PAY-1006", booking_ref: "BK-55006", processor_name: "process-out", processor_payment_id: "tr_PO7840", method: "card", country: "CL", amount: 9900, currency: "USD", status: "pending", refunded_amount: 0, created_at: "2026-12-24T08:00:00Z", last_webhook_at: null },
  { payment_ref: "PAY-1007", booking_ref: "BK-55007", processor_name: "ebanx", processor_payment_id: "EBX-5f2a", method: "pix", country: "BR", amount: 35000, currency: "BRL", status: "captured", refunded_amount: 0, created_at: "2026-12-20T13:00:00Z", last_webhook_at: "2026-12-20T13:01:30Z" },
  // Paid at EBANX, webhook never arrived, booking still pending internally:
  { payment_ref: "PAY-1008", booking_ref: "BK-55008", processor_name: "EBANX", processor_payment_id: "EBX-6b91", method: "pix", country: "BR", amount: 18000, currency: "BRL", status: "pending", refunded_amount: 0, created_at: "2026-12-23T16:40:00Z", last_webhook_at: null },
  { payment_ref: "PAY-1009", booking_ref: "BK-55009", processor_name: "ebanx", processor_payment_id: "EBX-7c03", method: "boleto", country: "BR", amount: 9500, currency: "BRL", status: "cancelled", refunded_amount: 0, created_at: "2026-12-18T10:00:00Z", last_webhook_at: "2026-12-21T00:00:05Z" },
  { payment_ref: "PAY-1010", booking_ref: "BK-55010", processor_name: "dlocal", processor_payment_id: "D-MX-4410", method: "oxxo", country: "MX", amount: 145000, currency: "MXN", status: "captured", refunded_amount: 0, created_at: "2026-12-21T12:00:00Z", last_webhook_at: "2026-12-21T12:30:02Z" },
  // Amount mismatch between our record and the provider:
  { payment_ref: "PAY-1011", booking_ref: "BK-55011", processor_name: "dLocal", processor_payment_id: "D-CO-4521", method: "card", country: "CO", amount: 30000000, currency: "COP", status: "refused", refunded_amount: 0, created_at: "2026-12-22T17:14:00Z", last_webhook_at: "2026-12-22T17:15:01Z" },
  // processor_name that nobody mapped yet:
  { payment_ref: "PAY-1012", booking_ref: "BK-55012", processor_name: "stripe", processor_payment_id: "pi_123", method: "card", country: "DE", amount: 5000, currency: "EUR", status: "captured", refunded_amount: 0, created_at: "2026-12-24T10:00:00Z", last_webhook_at: "2026-12-24T10:00:02Z" },
];

export class InternalDb {
  private db: DatabaseSync;

  constructor(seed: InternalPayment[] = SEED) {
    this.db = new DatabaseSync(":memory:");
    this.db.exec(`CREATE TABLE payments (
      payment_ref TEXT PRIMARY KEY, booking_ref TEXT NOT NULL, processor_name TEXT NOT NULL,
      processor_payment_id TEXT NOT NULL, method TEXT NOT NULL, country TEXT NOT NULL,
      amount INTEGER NOT NULL, currency TEXT NOT NULL, status TEXT NOT NULL,
      refunded_amount INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, last_webhook_at TEXT
    )`);
    const insert = this.db.prepare(`INSERT INTO payments VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`);
    for (const p of seed) {
      insert.run(p.payment_ref, p.booking_ref, p.processor_name, p.processor_payment_id, p.method, p.country,
        p.amount, p.currency, p.status, p.refunded_amount, p.created_at, p.last_webhook_at);
    }
  }

  /** Accepts a payment ref, a booking ref or the processor's own id: whatever the person has at hand. */
  findPayment(reference: string): InternalPayment | null {
    const row = this.db
      .prepare(`SELECT * FROM payments WHERE payment_ref = ? OR booking_ref = ? OR processor_payment_id = ? LIMIT 1`)
      .get(reference, reference, reference);
    return (row as unknown as InternalPayment) ?? null;
  }

  listPayments(filter: { from?: string; to?: string; processor?: string; status?: string } = {}): InternalPayment[] {
    const where: string[] = [];
    const args: string[] = [];
    if (filter.from) { where.push("created_at >= ?"); args.push(filter.from); }
    if (filter.to) { where.push("created_at <= ?"); args.push(filter.to); }
    if (filter.processor) { where.push("lower(replace(replace(processor_name,'-',''),' ','')) = ?"); args.push(filter.processor.toLowerCase()); }
    if (filter.status) { where.push("status = ?"); args.push(filter.status); }
    const sql = `SELECT * FROM payments ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY created_at`;
    return this.db.prepare(sql).all(...args) as unknown as InternalPayment[];
  }
}
