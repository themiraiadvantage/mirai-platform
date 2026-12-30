-- CreateTable
CREATE TABLE "MiraiPass" (
  "id" TEXT NOT NULL,
  "plotId" TEXT NOT NULL,
  "reportNo" TEXT NOT NULL,
  "reportDate" TEXT NOT NULL,
  "surveyor" TEXT NOT NULL,
  "size" TEXT NOT NULL,
  "coordinate" TEXT NOT NULL,
  "summary" TEXT NOT NULL,
  "suitability" JSONB NOT NULL,
  "findings" JSONB NOT NULL,
  "beforePayment" JSONB NOT NULL,
  "disclaimer" TEXT NOT NULL DEFAULT '',
  "published" BOOLEAN NOT NULL DEFAULT false,
  "version" INTEGER NOT NULL DEFAULT 1,
  "authorId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MiraiPass_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MiraiPass_plotId_key" ON "MiraiPass"("plotId");

-- AddForeignKey
ALTER TABLE "MiraiPass" ADD CONSTRAINT "MiraiPass_plotId_fkey" FOREIGN KEY ("plotId") REFERENCES "PropertyPlot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MiraiPass" ADD CONSTRAINT "MiraiPass_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
