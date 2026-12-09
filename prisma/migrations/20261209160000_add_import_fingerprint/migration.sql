-- REC-012: deduplication fingerprint for imported transactions.
-- Nullable: manual transactions keep NULL and Postgres unique allows
-- multiple NULLs, so only imports are deduplicated.
ALTER TABLE "transactions" ADD COLUMN "import_fingerprint" VARCHAR(64);
CREATE UNIQUE INDEX "transactions_household_id_account_id_import_fingerprint_key"
  ON "transactions" ("household_id", "account_id", "import_fingerprint");
