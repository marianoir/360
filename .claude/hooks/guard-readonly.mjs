// PreToolUse hook for Edit/Write: keeps the MCP server read-only.
// If an edit introduces money-moving operations in src/, the edit is blocked.
import { readFileSync } from "node:fs";

const input = JSON.parse(readFileSync(0, "utf8"));
const path = (input.tool_input?.file_path ?? "").replaceAll("\\", "/");
if (!path.includes("/src/")) process.exit(0);

const text = [input.tool_input?.content, input.tool_input?.new_string].filter(Boolean).join("\n");
const forbidden = /\b(refundPayment|capturePayment|cancelPayment|voidPayment|createRefund)\b|registerTool\(\s*["'](refund|capture|cancel|void)/i;
const writesDb = /\b(INSERT|UPDATE|DELETE)\b[\s\S]{0,40}\bpayments\b/i;

if (forbidden.test(text) || (writesDb.test(text) && !path.endsWith("internal-db.ts"))) {
  console.error("Blocked by guard-readonly: this server must stay read-only (no refunds, captures, cancellations or DB writes). See CLAUDE.md.");
  process.exit(2);
}
