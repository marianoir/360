# CLAUDE.md

Instructions for agents working in this repo.

## What this is
A read-only MCP server for payment investigations. A person gives a payment reference; the server finds it in the
internal database, reads `processor_name` from that row, queries the matching processor adapter and explains the
difference between both sides in plain language.

```
reference ─▶ internal DB (payments row) ─▶ processor_name ─▶ registry ─▶ adapter (Adyen | ProcessOut | EBANX | dLocal)
                                                                              │
                                     diagnose(internal, provider, webhooks) ◀─┘ ─▶ findings in plain language
```

## Rules
- **Read-only, always.** Never add tools or adapter methods that refund, capture, cancel or write to the database.
  Agents investigate; humans act.
- **Never handle card data.** No PAN, CVV or full card details in code, fixtures, logs or tool output.
- **Money is integers in minor units.** Convert at the adapter boundary, never with floats elsewhere.
- **Adapters translate, they don't decide.** Provider-specific status mapping lives in `src/providers/adapters.ts`;
  business rules live only in `src/diagnose.ts`.
- **Messages are for non-technical readers.** Every `Finding.message` must make sense to someone in operations or
  support. Put technical detail in `rawStatus` or the suggested action, not in the headline.
- **`processor_name` values are messy.** Extend `normalizeProcessorName` instead of patching data.
- Unknown processors return a clear error. Never guess a provider.

## Workflow
1. For a new feature, write or update the spec in the PR description first.
2. Implement in small steps; run `npm run typecheck && npm test` after each one (a hook does this on every edit).
3. Before finishing, run the `payments-reviewer` agent on the diff and address its findings.
4. Run `npm run smoke` to exercise the server end to end through a real MCP client.

## Commands
- `npm run build` · `npm test` · `npm run typecheck` · `npm run smoke`

## Skills
- `add-psp-adapter`: add a new processor end to end.
- `diagnose-payment`: investigate a payment reported by a colleague and write the answer for them.
