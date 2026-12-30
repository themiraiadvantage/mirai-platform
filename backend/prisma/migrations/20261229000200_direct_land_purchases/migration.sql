-- Preserve historical links and copy ownership and pricing into purchase records.
ALTER TABLE "PlotPurchase" ADD COLUMN "userId" TEXT, ADD COLUMN "plotId" TEXT, ADD COLUMN "snapshot" JSONB;
UPDATE "PlotPurchase" p SET "userId" = r."userId", "plotId" = r."plotId", "snapshot" = r."snapshot"
FROM "PlotReservation" r WHERE p."reservationId" = r."id";
ALTER TABLE "PlotPurchase" ALTER COLUMN "userId" SET NOT NULL,
  ALTER COLUMN "plotId" SET NOT NULL, ALTER COLUMN "snapshot" SET NOT NULL,
  ALTER COLUMN "reservationId" DROP NOT NULL;
ALTER TABLE "PlotPurchase" ADD CONSTRAINT "PlotPurchase_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "PlotPurchase_plotId_fkey" FOREIGN KEY ("plotId") REFERENCES "PropertyPlot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "PlotPurchase_userId_createdAt_idx" ON "PlotPurchase"("userId", "createdAt");
CREATE INDEX "PlotPurchase_plotId_idx" ON "PlotPurchase"("plotId");
-- Keep every previously held plot unavailable while its historical record is retained.
UPDATE "PropertyPlot" SET "availability" = 'In progress' WHERE "availability" = 'Reserved';
