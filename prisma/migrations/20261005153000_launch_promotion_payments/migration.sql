CREATE TYPE "PaymentCheckoutStatus" AS ENUM ('PENDING', 'PAID', 'FAILED', 'EXPIRED');

CREATE TABLE "promotions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" VARCHAR(64) NOT NULL,
    "discount_percent" INTEGER NOT NULL,
    "usage_limit" INTEGER NOT NULL,
    "used" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "promotions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "promotions_discount_percent_check" CHECK ("discount_percent" BETWEEN 1 AND 99),
    CONSTRAINT "promotions_usage_limit_check" CHECK ("usage_limit" > 0),
    CONSTRAINT "promotions_used_check" CHECK ("used" >= 0 AND "used" <= "usage_limit")
);

CREATE TABLE "payment_checkouts" (
    "id" VARCHAR(24) NOT NULL,
    "category_slug" VARCHAR(80) NOT NULL,
    "branded" BOOLEAN NOT NULL,
    "subtotal_minor" INTEGER NOT NULL,
    "discount_minor" INTEGER NOT NULL DEFAULT 0,
    "total_minor" INTEGER NOT NULL,
    "discount_percent" INTEGER NOT NULL DEFAULT 0,
    "promo_code" VARCHAR(64),
    "currency" CHAR(3) NOT NULL,
    "status" "PaymentCheckoutStatus" NOT NULL DEFAULT 'PENDING',
    "provider" VARCHAR(32) NOT NULL DEFAULT 'mock',
    "provider_payment_id" VARCHAR(128),
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "confirmed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "payment_checkouts_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "payment_checkouts_amounts_check" CHECK (
      "subtotal_minor" > 0
      AND "discount_minor" >= 0
      AND "total_minor" = "subtotal_minor" - "discount_minor"
      AND "total_minor" >= 0
    ),
    CONSTRAINT "payment_checkouts_discount_check" CHECK ("discount_percent" BETWEEN 0 AND 99)
);

CREATE TABLE "promotion_redemptions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "promotion_id" UUID NOT NULL,
    "checkout_id" VARCHAR(24) NOT NULL,
    "provider_payment_id" VARCHAR(128) NOT NULL,
    "discount_minor" INTEGER NOT NULL,
    "confirmed_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "promotion_redemptions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "promotion_redemptions_discount_check" CHECK ("discount_minor" > 0)
);

CREATE UNIQUE INDEX "promotions_code_key" ON "promotions"("code");
CREATE UNIQUE INDEX "payment_checkouts_provider_payment_id_key" ON "payment_checkouts"("provider_payment_id");
CREATE INDEX "payment_checkouts_status_expires_at_idx" ON "payment_checkouts"("status", "expires_at");
CREATE INDEX "payment_checkouts_promo_code_idx" ON "payment_checkouts"("promo_code");
CREATE UNIQUE INDEX "promotion_redemptions_checkout_id_key" ON "promotion_redemptions"("checkout_id");
CREATE UNIQUE INDEX "promotion_redemptions_provider_payment_id_key" ON "promotion_redemptions"("provider_payment_id");
CREATE INDEX "promotion_redemptions_promotion_id_confirmed_at_idx" ON "promotion_redemptions"("promotion_id", "confirmed_at");

ALTER TABLE "promotion_redemptions"
  ADD CONSTRAINT "promotion_redemptions_promotion_id_fkey"
  FOREIGN KEY ("promotion_id") REFERENCES "promotions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "promotion_redemptions"
  ADD CONSTRAINT "promotion_redemptions_checkout_id_fkey"
  FOREIGN KEY ("checkout_id") REFERENCES "payment_checkouts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

GRANT USAGE ON SCHEMA public TO smeta_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO smeta_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO smeta_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO smeta_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO smeta_app;
