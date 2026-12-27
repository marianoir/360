---
name: add-psp-adapter
description: Add a new payment processor end to end (adapter, registry alias, fixtures, tests). Use when asked to support a new PSP or a new processor_name value.
---

# Add a payment processor

1. **Read the provider's docs first** (payment lookup endpoint, status list, refund fields, webhook/notification
   format). Write down the full raw status list before coding.
2. **Fixtures:** add realistic raw responses to `src/providers/fixtures.ts` in the provider's own shape. Include at
   least one success, one refusal and one refund. No real card data.
3. **Adapter:** add a class in `src/providers/adapters.ts` implementing `PaymentProvider`:
   - map every raw status explicitly; unknown statuses fall back to `pending`, never to `captured`
   - convert amounts to integer minor units at this boundary
   - keep the raw status in `rawStatus`
4. **Registry:** add the provider to `providers` in `src/providers/registry.ts`, plus aliases for the spellings
   that appear in the `processor_name` column.
5. **Tests:** in `tests/`, cover routing from a messy `processor_name`, status mapping and one diagnosis case.
6. Run `npm run typecheck && npm test`, then `npm run smoke`.
7. Run the `payments-reviewer` agent on the diff and fix what it reports.

Do not add any operation that moves money. If the request needs one, stop and say so.
