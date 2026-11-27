CREATE TABLE "FencingRequest" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "plotId" TEXT NOT NULL REFERENCES "PropertyPlot"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "service" TEXT NOT NULL CHECK ("service" IN ('BOTH','FENCING','TAGGING')),
  "notes" TEXT NOT NULL DEFAULT '',
  "scope" TEXT NOT NULL DEFAULT '',
  "status" TEXT NOT NULL DEFAULT 'REQUESTED' CHECK ("status" IN ('REQUESTED','QUOTED','ACCEPTED','IN_PROGRESS','COMPLETED','CANCELLED')),
  "baseKobo" BIGINT,
  "bufferKobo" BIGINT,
  "totalKobo" BIGINT,
  "version" INTEGER NOT NULL DEFAULT 1,
  "acceptedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "FencingRequest_quote_check" CHECK (
    ("baseKobo" IS NULL AND "bufferKobo" IS NULL AND "totalKobo" IS NULL AND "status" IN ('REQUESTED','CANCELLED')) OR
    ("baseKobo" IS NOT NULL AND "bufferKobo" IS NOT NULL AND "totalKobo" IS NOT NULL AND "baseKobo" > 0 AND "bufferKobo" = ("baseKobo" * 30 + 50) / 100 AND "totalKobo" = "baseKobo" + "bufferKobo")
  )
);
CREATE INDEX "FencingRequest_userId_createdAt_id_idx" ON "FencingRequest"("userId","createdAt","id");
CREATE INDEX "FencingRequest_status_createdAt_id_idx" ON "FencingRequest"("status","createdAt","id");
CREATE UNIQUE INDEX "FencingRequest_one_open_request" ON "FencingRequest"("userId","plotId") WHERE "status" NOT IN ('COMPLETED','CANCELLED');
