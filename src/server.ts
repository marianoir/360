#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { STATUS_EXPLANATIONS } from "./diagnose.js";
import { knownProcessors } from "./providers/registry.js";
import { PaymentsService } from "./service.js";

// MCP server exposing READ-ONLY payment tools to any MCP client (Claude Code, Claude Desktop…).
// There are deliberately no tools that refund, capture or cancel: agents investigate, humans act.

const service = new PaymentsService();
const server = new McpServer({ name: "payments-agent-demo", version: "0.1.0" });

const json = (data: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] });

server.registerTool(
  "lookup_payment",
  {
    title: "Look up a payment",
    description:
      "Find a payment by payment ref, booking ref or processor id. Reads it from the internal database, " +
      "uses its processor_name to query the right processor (Adyen, ProcessOut, EBANX, dLocal), and returns " +
      "both sides plus a plain-language diagnosis. Use this for any 'what happened with this payment?' question.",
    inputSchema: { reference: z.string().min(3).describe("Payment ref (PAY-…), booking ref (BK-…) or processor payment id") },
  },
  async ({ reference }) => json(await service.lookup(reference)),
);

server.registerTool(
  "reconcile_payments",
  {
    title: "Reconcile payments",
    description:
      "Compare every internal payment in a date range (optionally one processor) against the processors and list " +
      "only the ones that need attention: status, amount or refund mismatches, missing webhooks, stuck pending payments.",
    inputSchema: {
      from: z.string().optional().describe("ISO date, inclusive"),
      to: z.string().optional().describe("ISO date, inclusive"),
      processor: z.string().optional().describe(`One of: ${knownProcessors.join(", ")}`),
    },
  },
  async (args) => json(await service.reconcile(args)),
);

server.registerTool(
  "explain_status",
  {
    title: "Explain a payment status",
    description: "Explain in plain language what a payment status means, for non-technical colleagues.",
    inputSchema: { status: z.enum(Object.keys(STATUS_EXPLANATIONS) as [keyof typeof STATUS_EXPLANATIONS, ...(keyof typeof STATUS_EXPLANATIONS)[]]) },
  },
  async ({ status }) => json({ status, explanation: STATUS_EXPLANATIONS[status] }),
);

server.registerTool(
  "list_processors",
  {
    title: "List supported processors",
    description: "List the processors this server can query, i.e. the processor_name values it understands.",
    inputSchema: {},
  },
  async () => json({ processors: knownProcessors }),
);

await server.connect(new StdioServerTransport());
