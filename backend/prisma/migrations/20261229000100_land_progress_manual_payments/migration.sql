-- Additive migration. Existing purchase, reservation and payment records are retained.
CREATE TABLE "LandProgress" (
  "id" TEXT NOT NULL,
  "purchaseId" TEXT NOT NULL,
  "milestone" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "videoUrl" TEXT,
  "photo" BYTEA,
  "photoMime" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LandProgress_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "LandProgress_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "PlotPurchase"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "LandProgress_purchaseId_createdAt_idx" ON "LandProgress"("purchaseId", "createdAt");
CREATE TABLE "FencingInstalment" (
  "id" TEXT NOT NULL,
  "requestId" TEXT NOT NULL,
  "number" INTEGER NOT NULL,
  "amountKobo" BIGINT NOT NULL,
  "dueAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "FencingInstalment_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "FencingInstalment_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "FencingRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "FencingInstalment_requestId_number_key" ON "FencingInstalment"("requestId", "number");
ALTER TABLE "BuyerPayment" ADD COLUMN "fencingInstalmentId" TEXT,
  ADD COLUMN "manualReference" TEXT, ADD COLUMN "confirmedBy" TEXT;
CREATE UNIQUE INDEX "BuyerPayment_manualReference_key" ON "BuyerPayment"("manualReference");
ALTER TABLE "BuyerPayment" ADD CONSTRAINT "BuyerPayment_fencingInstalmentId_fkey"
  FOREIGN KEY ("fencingInstalmentId") REFERENCES "FencingInstalment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE TABLE "PassInstalment" (
  "id" TEXT NOT NULL,
  "cataloguePaymentId" TEXT NOT NULL,
  "number" INTEGER NOT NULL,
  "amountKobo" BIGINT NOT NULL,
  "dueAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PassInstalment_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PassInstalment_cataloguePaymentId_fkey" FOREIGN KEY ("cataloguePaymentId") REFERENCES "CataloguePayment"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "PassInstalment_cataloguePaymentId_number_key" ON "PassInstalment"("cataloguePaymentId", "number");
ALTER TABLE "BuyerPayment" ADD COLUMN "passInstalmentId" TEXT;
ALTER TABLE "BuyerPayment" ADD CONSTRAINT "BuyerPayment_passInstalmentId_fkey"
  FOREIGN KEY ("passInstalmentId") REFERENCES "PassInstalment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
