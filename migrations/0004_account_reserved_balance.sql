ALTER TABLE "accounts" ADD COLUMN IF NOT EXISTS "reserved_balance" numeric(12, 2) DEFAULT '0' NOT NULL;
