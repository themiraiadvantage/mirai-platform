ALTER TABLE "User" ADD COLUMN "showAnnouncements" BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE "PlotPurchase" (
    "id" TEXT NOT NULL,
    "reservationId" TEXT NOT NULL,
    "plan" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "allocatedAt" TIMESTAMP(3),
    "documentId" TEXT,
    CONSTRAINT "PlotPurchase_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PurchaseInstalment" (
    "id" TEXT NOT NULL,
    "purchaseId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "amountKobo" BIGINT NOT NULL,
    "dueAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PurchaseInstalment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BuyerPayment" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "instalmentId" TEXT,
    "coRequestId" TEXT,
    "reference" TEXT NOT NULL,
    "amountKobo" BIGINT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "authorizationUrl" TEXT,
    "providerId" TEXT,
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BuyerPayment_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "BuyerPayment_target_check" CHECK (num_nonnulls("instalmentId", "coRequestId") = 1),
    CONSTRAINT "BuyerPayment_amount_check" CHECK ("amountKobo" > 0)
);

CREATE UNIQUE INDEX "PlotPurchase_reservationId_key" ON "PlotPurchase"("reservationId");
CREATE UNIQUE INDEX "PurchaseInstalment_purchaseId_number_key" ON "PurchaseInstalment"("purchaseId", "number");
CREATE UNIQUE INDEX "BuyerPayment_reference_key" ON "BuyerPayment"("reference");
CREATE UNIQUE INDEX "BuyerPayment_providerId_key" ON "BuyerPayment"("providerId");
CREATE INDEX "BuyerPayment_userId_createdAt_id_idx" ON "BuyerPayment"("userId", "createdAt", "id");
CREATE INDEX "BuyerPayment_instalmentId_status_idx" ON "BuyerPayment"("instalmentId", "status");
CREATE INDEX "BuyerPayment_coRequestId_status_idx" ON "BuyerPayment"("coRequestId", "status");
CREATE UNIQUE INDEX "BuyerPayment_one_confirmed_instalment" ON "BuyerPayment"("instalmentId") WHERE "status" = 'SUCCESS';

ALTER TABLE "PlotPurchase" ADD CONSTRAINT "PlotPurchase_reservationId_fkey" FOREIGN KEY ("reservationId") REFERENCES "PlotReservation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PlotPurchase" ADD CONSTRAINT "PlotPurchase_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "PlotAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PurchaseInstalment" ADD CONSTRAINT "PurchaseInstalment_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "PlotPurchase"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "BuyerPayment" ADD CONSTRAINT "BuyerPayment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "BuyerPayment" ADD CONSTRAINT "BuyerPayment_instalmentId_fkey" FOREIGN KEY ("instalmentId") REFERENCES "PurchaseInstalment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "BuyerPayment" ADD CONSTRAINT "BuyerPayment_coRequestId_fkey" FOREIGN KEY ("coRequestId") REFERENCES "CoRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
