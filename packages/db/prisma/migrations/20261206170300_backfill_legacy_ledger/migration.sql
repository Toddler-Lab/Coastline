-- Append missing historical postings; never edit payments, allocations or ledger history.
-- Historical commission/provider splits are unknown, so gross uses LEGACY_CLEARING.
-- Rollback: disable new legacy posting; any accounting corrections use reversal entries.
DO $$
DECLARE
  p RECORD;
  entry_id uuid;
BEGIN
  FOR p IN
    SELECT payment.* FROM payments payment
    WHERE payment.status = 'SUCCEEDED' AND payment.amount_minor > 0
      AND NOT EXISTS (SELECT 1 FROM payment_allocations a WHERE a.payment_id = payment.id)
      AND NOT EXISTS (
        SELECT 1 FROM ledger_entries e WHERE e.source_id = payment.id
          AND e.source_type = CASE WHEN payment.type = 'REFUND' THEN 'PAYMENT_REFUND' ELSE 'PAYMENT_CHARGE' END
      )
    ORDER BY payment.created_at, payment.id
  LOOP
    entry_id := gen_random_uuid();
    INSERT INTO ledger_entries(id, source_type, source_id, memo, posted_at)
    VALUES (entry_id, CASE WHEN p.type = 'REFUND' THEN 'PAYMENT_REFUND' ELSE 'PAYMENT_CHARGE' END,
      p.id, 'Legacy ' || lower(p.type::text) || ' ' || coalesce(p.external_ref, p.id::text) ||
        ' via ' || p.provider || '; commission and provider allocation unknown', p.created_at);
    INSERT INTO ledger_lines(id, entry_id, account, debit_minor, credit_minor, currency)
    VALUES
      (gen_random_uuid(), entry_id, 'GATEWAY_CLEARING',
        CASE WHEN p.type = 'CHARGE' THEN p.amount_minor ELSE 0 END,
        CASE WHEN p.type = 'REFUND' THEN p.amount_minor ELSE 0 END, p.currency),
      (gen_random_uuid(), entry_id, 'LEGACY_CLEARING',
        CASE WHEN p.type = 'REFUND' THEN p.amount_minor ELSE 0 END,
        CASE WHEN p.type = 'CHARGE' THEN p.amount_minor ELSE 0 END, p.currency);
  END LOOP;
END $$;
