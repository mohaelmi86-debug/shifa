-- SHIFA HEALTH — Enforce one invoice per payment.
-- Duplicate scan on the existing database returned no payment_id duplicates.
-- Prepared on shifa/backend-sync; not applied to production.
--
-- This unique partial index makes invoice recovery safe under concurrent
-- confirm-payment retries. NULL payment_id remains available for manual invoices.

CREATE UNIQUE INDEX IF NOT EXISTS uq_invoices_payment_id
  ON public.invoices (payment_id)
  WHERE payment_id IS NOT NULL;
