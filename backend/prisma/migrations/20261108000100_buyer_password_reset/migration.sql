CREATE TABLE "BuyerPasswordReset" (
  "userId" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BuyerPasswordReset_pkey" PRIMARY KEY ("userId"),
  CONSTRAINT "BuyerPasswordReset_userId_fkey" FOREIGN KEY ("userId")
    REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "BuyerPasswordReset_tokenHash_key" ON "BuyerPasswordReset"("tokenHash");
