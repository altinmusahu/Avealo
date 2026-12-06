-- Payments move from Stripe to Paysera Checkout. Columns are renamed, not
-- recreated, so existing payment and refund records keep their ids.

-- Webhooks: the payment provider's events are now Paysera's.
ALTER TYPE "WebhookSource" RENAME VALUE 'STRIPE' TO 'PAYSERA';

-- Users: the Stripe customer id was never used.
DROP INDEX IF EXISTS "users_stripeCustomerId_key";
ALTER TABLE "users" DROP COLUMN IF EXISTS "stripeCustomerId";

-- Payments and refunds: provider-neutral id columns.
ALTER TABLE "payments" RENAME COLUMN "stripePaymentIntentId" TO "providerPaymentId";
ALTER INDEX "payments_stripePaymentIntentId_key" RENAME TO "payments_providerPaymentId_key";
ALTER TABLE "refunds" RENAME COLUMN "stripeRefundId" TO "providerRefundId";
ALTER INDEX "refunds_stripeRefundId_key" RENAME TO "refunds_providerRefundId_key";

-- Orders: the Paysera order and payment link behind each checkout.
ALTER TABLE "orders" ADD COLUMN "paymentRef" TEXT;
ALTER TABLE "orders" ADD COLUMN "paymentLinkId" TEXT;
CREATE UNIQUE INDEX "orders_paymentRef_key" ON "orders"("paymentRef");
