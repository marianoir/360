import { describe, expect, it } from "vitest";
import { normalizeProcessorName, resolveProvider } from "../src/providers/registry.js";
import { PaymentsService } from "../src/service.js";

const NOW = new Date("2026-12-27T12:00:00Z");
const service = new PaymentsService();

const codes = async (ref: string) => {
  const r = await service.lookup(ref, NOW);
  if ("error" in r) throw new Error(r.error);
  return r.findings.map((f) => f.code);
};

describe("processor_name routing", () => {
  it("normalizes messy values from the database", () => {
    expect(normalizeProcessorName("ADYEN")).toBe("adyen");
    expect(normalizeProcessorName(" Process-Out ")).toBe("processout");
    expect(normalizeProcessorName("dLocal")).toBe("dlocal");
    expect(normalizeProcessorName("stripe")).toBeNull();
  });

  it("throws a clear error for unknown processors", () => {
    expect(() => resolveProvider("stripe")).toThrow(/Unknown processor_name/);
  });

  it("finds a payment by booking ref and routes it to the right processor", async () => {
    const r = await service.lookup("BK-55007", NOW);
    expect("error" in r).toBe(false);
    if (!("error" in r)) {
      expect(r.provider?.processor).toBe("ebanx");
      expect(r.overall).toBe("ok");
    }
  });

  it("finds a payment by the processor's own id", async () => {
    const r = await service.lookup("tr_PO7781", NOW);
    expect("error" in r ? null : r.provider?.processor).toBe("processout");
  });
});

describe("diagnosis", () => {
  it("detects a PIX paid at EBANX whose webhook never arrived", async () => {
    expect(await codes("PAY-1008")).toEqual(expect.arrayContaining(["STATUS_MISMATCH", "NO_WEBHOOKS_AT_PROCESSOR"]));
  });

  it("detects a refund made at Adyen but missing internally", async () => {
    expect(await codes("PAY-1003")).toEqual(expect.arrayContaining(["STATUS_MISMATCH", "REFUND_MISMATCH"]));
  });

  it("detects an amount mismatch with dLocal", async () => {
    expect(await codes("PAY-1011")).toContain("AMOUNT_MISMATCH");
  });

  it("flags a payment stuck in review at ProcessOut", async () => {
    expect(await codes("PAY-1006")).toContain("STALE_PENDING");
  });

  it("explains a plain refusal without raising an alarm", async () => {
    const r = await service.lookup("PAY-1002", NOW);
    if ("error" in r) throw new Error(r.error);
    expect(r.overall).toBe("info");
    expect(r.findings[0].message).toMatch(/Not enough balance/);
  });

  it("reports unsupported processors instead of guessing", async () => {
    const r = await service.lookup("PAY-1012", NOW);
    expect("error" in r && r.error).toMatch(/does not support yet/);
  });
});

describe("reconciliation", () => {
  it("returns only the payments that need attention", async () => {
    const r = await service.reconcile({}, NOW);
    expect(r.checked).toBe(12);
    const refs = r.issues.map((i) => ("paymentRef" in i ? i.paymentRef : "error"));
    expect(refs).toEqual(expect.arrayContaining(["PAY-1003", "PAY-1006", "PAY-1008", "PAY-1011", "error"]));
    expect(refs).not.toContain("PAY-1001");
  });

  it("can be limited to one processor", async () => {
    const r = await service.reconcile({ processor: "ebanx" }, NOW);
    expect(r.checked).toBe(3);
  });
});
