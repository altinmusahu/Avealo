-- CreateTable
CREATE TABLE "google_app_codes" (
    "id" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "codeChallenge" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "google_app_codes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "google_app_codes_codeHash_key" ON "google_app_codes"("codeHash");

-- CreateIndex
CREATE INDEX "google_app_codes_userId_idx" ON "google_app_codes"("userId");

-- CreateIndex
CREATE INDEX "google_app_codes_expiresAt_idx" ON "google_app_codes"("expiresAt");

-- AddForeignKey
ALTER TABLE "google_app_codes" ADD CONSTRAINT "google_app_codes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
