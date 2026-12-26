-- CreateEnum
CREATE TYPE "FulfilmentState" AS ENUM ('PENDING', 'SUBMITTING', 'PROCESSING', 'FULFILLED', 'AWAITING_BALANCE', 'UNKNOWN', 'NEEDS_REVIEW', 'FAILED', 'REFUNDED');

-- CreateEnum
CREATE TYPE "FulfilmentKind" AS ENUM ('NEW_ESIM', 'TOP_UP');

-- CreateEnum
CREATE TYPE "SupplierRefundStatus" AS ENUM ('REQUESTED', 'ACCEPTED', 'CREDITED', 'REJECTED');

-- AlterEnum
ALTER TYPE "WebhookSource" ADD VALUE 'KEEPGO';

-- AlterTable
ALTER TABLE "plans" ADD COLUMN     "allowBelowCost" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "bundleId" INTEGER,
ADD COLUMN     "destinationName" TEXT,
ADD COLUMN     "priceOverrideMinor" INTEGER,
ADD COLUMN     "saleBlocked" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "smsCount" INTEGER,
ADD COLUMN     "supplierMb" INTEGER,
ADD COLUMN     "voiceMinutes" INTEGER,
ADD COLUMN     "withdrawnAt" TIMESTAMP(3),
ALTER COLUMN "validityDays" DROP NOT NULL;

-- AlterTable
ALTER TABLE "order_items" ADD COLUMN     "costMinor" INTEGER;

-- AlterTable
ALTER TABLE "esims" ADD COLUMN     "blockTier" TEXT,
ADD COLUMN     "blockedAt" TIMESTAMP(3),
ADD COLUMN     "lowDataKey" TEXT,
ADD COLUMN     "nextSyncAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "phoneNumber" TEXT,
ADD COLUMN     "statusAt" TIMESTAMP(3),
ADD COLUMN     "syncedAt" TIMESTAMP(3),
ADD COLUMN     "usageAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "bundles" (
    "id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "bundleType" TEXT NOT NULL,
    "isEsim" BOOLEAN NOT NULL DEFAULT true,
    "isUnlimited" BOOLEAN NOT NULL DEFAULT false,
    "hasNumber" BOOLEAN NOT NULL DEFAULT false,
    "countryCodes" TEXT[],
    "networks" JSONB NOT NULL DEFAULT '{}',
    "privacyIp" TEXT,
    "kycRequired" BOOLEAN NOT NULL DEFAULT false,
    "blockTier" TEXT,
    "isAsync" BOOLEAN NOT NULL DEFAULT false,
    "markupBps" INTEGER,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "syncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bundles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shop_settings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "markupBps" INTEGER NOT NULL DEFAULT 2000,
    "paymentFeeBps" INTEGER NOT NULL DEFAULT 0,
    "paymentFeeMinor" INTEGER NOT NULL DEFAULT 0,
    "lowBalanceMinor" INTEGER NOT NULL DEFAULT 5000,
    "alertEmail" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shop_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fulfilments" (
    "id" TEXT NOT NULL,
    "orderItemId" TEXT NOT NULL,
    "kind" "FulfilmentKind" NOT NULL,
    "status" "FulfilmentState" NOT NULL DEFAULT 'PENDING',
    "idempotencyKey" TEXT NOT NULL,
    "endpoint" TEXT,
    "body" JSONB,
    "iccid" TEXT,
    "keepgoRequestId" TEXT,
    "lastRequestId" TEXT,
    "transactionId" TEXT,
    "dataBundleId" INTEGER,
    "expectedCostMinor" INTEGER NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "uncertain" BOOLEAN NOT NULL DEFAULT false,
    "lastErrorCode" TEXT,
    "lastError" TEXT,
    "firstSentAt" TIMESTAMP(3),
    "lastSentAt" TIMESTAMP(3),
    "resentAt" TIMESTAMP(3),
    "checks" INTEGER NOT NULL DEFAULT 0,
    "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fulfilledAt" TIMESTAMP(3),
    "emailSentAt" TIMESTAMP(3),
    "emailAttempts" INTEGER NOT NULL DEFAULT 0,
    "emailNextAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "delayEmailAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fulfilments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "worker_state" (
    "key" TEXT NOT NULL,
    "lockedBy" TEXT,
    "lockedUntil" TIMESTAMP(3),
    "lastRunAt" TIMESTAMP(3),
    "value" JSONB,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "worker_state_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "adminId" TEXT NOT NULL,
    "adminEmail" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "targetType" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "details" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supplier_refunds" (
    "id" TEXT NOT NULL,
    "esimId" TEXT NOT NULL,
    "keepgoRefundId" TEXT,
    "status" "SupplierRefundStatus" NOT NULL DEFAULT 'REQUESTED',
    "reason" TEXT NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "supplier_refunds_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "bundles_isActive_idx" ON "bundles"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "fulfilments_orderItemId_key" ON "fulfilments"("orderItemId");

-- CreateIndex
CREATE UNIQUE INDEX "fulfilments_idempotencyKey_key" ON "fulfilments"("idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "fulfilments_keepgoRequestId_key" ON "fulfilments"("keepgoRequestId");

-- CreateIndex
CREATE INDEX "fulfilments_status_nextAttemptAt_idx" ON "fulfilments"("status", "nextAttemptAt");

-- CreateIndex
CREATE INDEX "fulfilments_iccid_idx" ON "fulfilments"("iccid");

-- CreateIndex
CREATE INDEX "audit_logs_targetType_targetId_idx" ON "audit_logs"("targetType", "targetId");

-- CreateIndex
CREATE INDEX "audit_logs_createdAt_idx" ON "audit_logs"("createdAt");

-- CreateIndex
CREATE INDEX "supplier_refunds_esimId_idx" ON "supplier_refunds"("esimId");

-- CreateIndex
CREATE INDEX "plans_bundleId_idx" ON "plans"("bundleId");

-- CreateIndex
CREATE INDEX "esims_nextSyncAt_idx" ON "esims"("nextSyncAt");

-- AddForeignKey
ALTER TABLE "plans" ADD CONSTRAINT "plans_bundleId_fkey" FOREIGN KEY ("bundleId") REFERENCES "bundles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fulfilments" ADD CONSTRAINT "fulfilments_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "order_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_refunds" ADD CONSTRAINT "supplier_refunds_esimId_fkey" FOREIGN KEY ("esimId") REFERENCES "esims"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

