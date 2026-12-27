import type { PaymentProvider, ProcessorName } from "../types.js";
import { AdyenProvider, DLocalProvider, EbanxProvider, ProcessOutProvider } from "./adapters.js";

// The internal database stores the processor in a free-text column (`processor_name`).
// This registry is the single place that turns that value into an adapter.
// Adding a new PSP = one adapter class + one line here.

const providers: Record<ProcessorName, PaymentProvider> = {
  adyen: new AdyenProvider(),
  processout: new ProcessOutProvider(),
  ebanx: new EbanxProvider(),
  dlocal: new DLocalProvider(),
};

/** Tolerates the usual inconsistencies found in legacy data: case, spaces, dashes. */
export function normalizeProcessorName(raw: string): ProcessorName | null {
  const key = raw.trim().toLowerCase().replace(/[\s_-]/g, "");
  const aliases: Record<string, ProcessorName> = {
    adyen: "adyen",
    processout: "processout", po: "processout",
    ebanx: "ebanx",
    dlocal: "dlocal",
  };
  return aliases[key] ?? null;
}

export function resolveProvider(processorName: string): PaymentProvider {
  const name = normalizeProcessorName(processorName);
  if (!name) {
    throw new Error(`Unknown processor_name "${processorName}". Known: ${Object.keys(providers).join(", ")}`);
  }
  return providers[name];
}

export const knownProcessors = Object.keys(providers) as ProcessorName[];
