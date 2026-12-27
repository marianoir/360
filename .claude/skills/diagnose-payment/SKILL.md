---
name: diagnose-payment
description: Investigate a payment a colleague asks about ("the customer says they paid", "why was this refused?") using the payments MCP server, and write the answer for them.
---

# Diagnose a payment for a colleague

1. Call `lookup_payment` with whatever reference they gave (payment ref, booking ref or processor id).
2. If it returns an error, say exactly what is missing (not found, or unsupported `processor_name`) and stop.
3. Read `overall` and `findings`:
   - `ok` / `info`: explain what happened in one or two sentences. Use `explain_status` if useful.
   - `warning` / `critical`: say what is wrong, what it means for the customer, and the suggested action.
4. Write the reply for a **non-technical reader**: no raw JSON, no stack traces, no internal ids beyond the booking
   ref. Amounts with currency.
5. If the fix needs an action (confirm a booking, update a refund, contact the processor), say who should do it.
   Never perform it yourself: this server is read-only on purpose.

Example reply:
> Booking BK-55008: the customer **did pay** (PIX, 180.00 BRL, confirmed by EBANX), but our system never got the
> confirmation, so the booking is still pending. Payments engineering should confirm the booking and replay the
> missing notification.
