import { InternalDb } from "./db/internal-db.js";
import { diagnose, type Diagnosis } from "./diagnose.js";
import { normalizeProcessorName, resolveProvider } from "./providers/registry.js";
import type { InternalPayment } from "./types.js";

// Orchestration used by the MCP tools. Flow for every lookup:
//   1. find the payment in OUR database (by payment ref, booking ref or processor id)
//   2. read `processor_name` from that row
//   3. call the matching processor adapter
//   4. compare both sides and explain the result

export class PaymentsService {
  constructor(private db = new InternalDb()) {}

  async lookup(reference: string, now = new Date()): Promise<Diagnosis | { error: string }> {
    const internal = this.db.findPayment(reference.trim());
    if (!internal) return { error: `No payment found in the internal database for "${reference}".` };
    return this.diagnoseRow(internal, now);
  }

  async diagnoseRow(internal: InternalPayment, now = new Date()): Promise<Diagnosis | { error: string }> {
    let provider;
    try {
      provider = resolveProvider(internal.processor_name);
    } catch (e) {
      return {
        error: `Payment ${internal.payment_ref} uses processor_name "${internal.processor_name}", which this server does not support yet.`,
      };
    }
    const [remote, webhooks] = await Promise.all([
      provider.getPayment(internal.processor_payment_id),
      provider.listWebhookEvents(internal.processor_payment_id),
    ]);
    return diagnose(internal, remote, webhooks, now);
  }

  async reconcile(filter: { from?: string; to?: string; processor?: string }, now = new Date()) {
    const processor = filter.processor ? normalizeProcessorName(filter.processor) ?? filter.processor : undefined;
    const rows = this.db.listPayments({ ...filter, processor });
    const results = await Promise.all(rows.map((r) => this.diagnoseRow(r, now)));
    const issues = results.filter((r) => "error" in r || r.overall === "critical" || r.overall === "warning");
    return {
      checked: rows.length,
      withIssues: issues.length,
      issues: issues.map((r) =>
        "error" in r
          ? { error: r.error }
          : { paymentRef: r.paymentRef, bookingRef: r.bookingRef, processor: r.processor, overall: r.overall, summary: r.summary },
      ),
    };
  }
}
