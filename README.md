# payments-agent-demo

A small, read-only **MCP server** that lets AI agents investigate payments across several processors
(**Adyen, ProcessOut, EBANX, dLocal**) and an internal orders database, and explain what happened in plain language.

> This is a clean-room demo with mock data. It reproduces the approach I use at work (internal MCP servers over our
> payment providers and our own database) without any proprietary code, data or configuration.

## The problem

When a customer says "I paid but my booking is still pending", someone has to:

1. find the payment in our database,
2. figure out which processor handled it,
3. log into that processor's dashboard and find the transaction,
4. compare both sides, check whether the webhook arrived, and work out what went wrong.

That usually needs a developer. With this server, anyone on the team can ask an agent
*"what happened with booking BK-55008?"* and get a clear answer in seconds.

## How it works

```
"BK-55008"
   │
   ▼
internal DB ── payments row ── processor_name = "EBANX"
                                    │
                                    ▼
                          registry (normalizes "EBANX", "ebanx", "process-out"…)
                                    │
                 ┌──────────┬───────┴─────┬──────────┐
                 ▼          ▼             ▼          ▼
               Adyen    ProcessOut      EBANX      dLocal      ← one adapter per processor,
                 └──────────┴──────┬──────┴──────────┘           each maps its own statuses
                                   ▼
                    diagnose(internal, provider, webhooks)     ← business rules in one place
                                   │
                                   ▼
        "The customer did pay (PIX, 180.00 BRL, confirmed by EBANX) but we never
         received the confirmation, so the booking is still pending."
```

- **The database decides the route.** Each payment row has a `processor_name`; the registry turns that (messy, legacy)
  value into the right adapter. Adding a processor is one adapter class and one registry line.
- **Adapters translate, they don't decide.** Each PSP has its own vocabulary (`Authorised`, `completed`, `CO`, `PAID`…).
  Adapters map it to one common model and convert money to integer minor units.
- **Business rules live in one file** (`src/diagnose.ts`): status, amount and refund mismatches, missing webhooks,
  payments stuck in review, plain refusals.
- **Output is written for non-technical colleagues.** Every finding has a plain-language message and a suggested action.
- **Read-only by design.** There are no tools to refund, capture or cancel. Agents investigate; humans act.

### Tools

| Tool | What it does |
|---|---|
| `lookup_payment` | Payment ref, booking ref or processor id → both sides + diagnosis |
| `reconcile_payments` | All payments in a range (optionally one processor) → only the ones that need attention |
| `explain_status` | What a payment status means, in plain language |
| `list_processors` | Which `processor_name` values the server understands |

## How I build with agents

The repo includes the setup I use day to day with Claude Code:

- **[`CLAUDE.md`](CLAUDE.md)**: the rules every agent follows here (read-only, no card data, money in minor units,
  where each kind of logic lives, messages for non-technical readers).
- **Hooks** ([`.claude/settings.json`](.claude/settings.json)):
  - `guard-bash` blocks dangerous shell commands (reading `.env`, force-push, write calls to external APIs).
  - `guard-readonly` blocks any edit that would add money-moving operations or DB writes to the server.
  - `check` runs typecheck and tests after every TypeScript edit and sends failures back to the agent.
- **Review agent** ([`.claude/agents/payments-reviewer.md`](.claude/agents/payments-reviewer.md)): reviews every diff
  cold for payment-specific risks (read-only guarantee, money handling, status mapping, plain language, sensitive data).
- **Skills**:
  - [`add-psp-adapter`](.claude/skills/add-psp-adapter/SKILL.md): adds a new processor end to end.
  - [`diagnose-payment`](.claude/skills/diagnose-payment/SKILL.md): answers a colleague's question about a payment,
    written for them.

My loop: I write the spec, agents implement in small steps with the hooks keeping them honest, the review agent goes
over the diff, and I review the result like a lead reviewing a team before anything is merged. I often run several of
these in parallel (for example one agent on a new adapter while another extends the diagnosis rules).

## Run it

Requires Node.js 22.13+.

```bash
npm install
npm test          # 12 tests: routing, diagnosis rules, reconciliation
npm run smoke     # builds and calls the server through a real MCP client
```

Use it from Claude Code: the repo ships a [`.mcp.json`](.mcp.json), so after `npm run build` the `payments` server is
available in this folder. Then ask things like:

- *"What happened with booking BK-55008?"*
- *"Reconcile all Adyen payments and tell me which ones need attention."*
- *"A customer in Colombia says they were charged a different amount. Check PAY-1011."*

### Example

```
> lookup_payment { "reference": "BK-55008" }
overall: critical
summary: Needs attention: STATUS_MISMATCH, NO_WEBHOOKS_AT_PROCESSOR.
- Our records say "pending" but ebanx says "captured" (raw: CO).
- ebanx shows no notifications for this payment even though its status is "captured".
  → The customer has paid. Confirm the booking and replay the missing webhook.
```

The seed data includes realistic cases: a refund made at Adyen but missing internally, a PIX paid at EBANX whose
webhook never arrived, a payment stuck in review at ProcessOut, an amount mismatch with dLocal, and a `processor_name`
nobody mapped yet.

## Going to production

What changes in a real deployment:

- adapters call each processor's API with **read-only, scoped credentials** instead of reading fixtures;
- the internal database is a **read replica or a restricted user**;
- tool calls are **logged for audit**, and responses never include card data;
- access is limited to the people and agents that need it.

## Project layout

```
src/
  server.ts              MCP server and tool definitions
  service.ts             lookup → processor_name → adapter → diagnosis
  diagnose.ts            business rules and plain-language explanations
  db/internal-db.ts      stand-in for the internal payments database
  providers/
    registry.ts          processor_name → adapter (with normalization)
    adapters.ts          Adyen, ProcessOut, EBANX, dLocal adapters
    fixtures.ts          mock provider responses, each in its own shape
tests/                   vitest suite
scripts/smoke.mjs        end-to-end check through an MCP client
.claude/                 hooks, review agent and skills
```

## License

MIT
