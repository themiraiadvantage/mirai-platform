-- Manual MIRAI Pass schedules use MANUAL while staff review instalments,
-- and PARTIAL after one or more instalments are confirmed.
ALTER TABLE "CataloguePayment"
  DROP CONSTRAINT IF EXISTS "CataloguePayment_status_check";

ALTER TABLE "CataloguePayment"
  ADD CONSTRAINT "CataloguePayment_status_check"
  CHECK ("status" IN ('PENDING', 'SUCCESS', 'FAILED', 'EXPIRED', 'MANUAL', 'PARTIAL'));
