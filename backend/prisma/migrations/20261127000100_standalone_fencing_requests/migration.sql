-- Service requests can be submitted without a reserved or purchased plot.
-- Existing plot links and service records are preserved.
ALTER TABLE "FencingRequest" ALTER COLUMN "plotId" DROP NOT NULL;
ALTER TABLE "FencingRequest" ADD COLUMN "siteLocation" TEXT NOT NULL DEFAULT '';
