CREATE TABLE "CataloguePayment" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "reference" TEXT NOT NULL UNIQUE,
  "amountKobo" BIGINT NOT NULL CHECK ("amountKobo" > 0),
  "mode" TEXT NOT NULL DEFAULT 'test',
  "status" TEXT NOT NULL DEFAULT 'PENDING' CHECK ("status" IN ('PENDING', 'SUCCESS', 'FAILED', 'EXPIRED')),
  "authorizationUrl" TEXT,
  "providerId" TEXT UNIQUE,
  "paidAt" TIMESTAMP(3),
  "startsAt" TIMESTAMP(3),
  "expiresAt" TIMESTAMP(3),
  "checkoutExpiresAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "CataloguePayment_userId_createdAt_id_idx" ON "CataloguePayment"("userId","createdAt","id");
CREATE INDEX "CataloguePayment_userId_status_expiresAt_idx" ON "CataloguePayment"("userId","status","expiresAt");
CREATE UNIQUE INDEX "CataloguePayment_one_pending_buyer" ON "CataloguePayment"("userId") WHERE "status" = 'PENDING';

-- Staff-created purchase agreements collect their land payments through instalments.
ALTER TABLE "PlotReservation" DROP CONSTRAINT "PlotReservation_amountKobo_check";
ALTER TABLE "PlotReservation" ADD CONSTRAINT "PlotReservation_amountKobo_check"
  CHECK ("amountKobo" > 0 OR ("amountKobo" = 0 AND "termsVersion" = 'purchase-agreement-v1'));

-- Preserve the remaining access already paid for under the previous per-plot model.
INSERT INTO "CataloguePayment" (
  "id","userId","reference","amountKobo","mode","status","providerId",
  "paidAt","startsAt","expiresAt","checkoutExpiresAt","createdAt"
)
SELECT DISTINCT ON (r."userId")
  gen_random_uuid()::text,r."userId",'LEGACY-' || p."reference",p."amountKobo",p."mode",'SUCCESS',p."providerId",
  p."paidAt",p."paidAt",r."accessExpiresAt",r."checkoutExpiresAt",p."createdAt"
FROM "PlotReservation" r JOIN "ReservationPayment" p ON p."reservationId" = r."id"
WHERE p."status" = 'SUCCESS' AND r."status" = 'ACTIVE' AND r."accessExpiresAt" > NOW()
ORDER BY r."userId",r."accessExpiresAt" DESC;

