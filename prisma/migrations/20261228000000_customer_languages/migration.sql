-- The language an order or support chat was made in, for the emails about it.
-- Railway DB was built with db push, so apply with:
--   npx prisma db execute --file prisma/migrations/20261228000000_customer_languages/migration.sql

-- CreateTable
CREATE TABLE "customer_languages" (
    "id" TEXT NOT NULL,
    "locale" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "customer_languages_pkey" PRIMARY KEY ("id")
);
