-- Household join codes: only the SHA-256 hash of the code is stored.
CREATE TABLE "household_join_codes" (
    "id" UUID NOT NULL,
    "household_id" UUID NOT NULL,
    "created_by_id" UUID NOT NULL,
    "code_hash" VARCHAR(64) NOT NULL,
    "role" "HouseholdRole" NOT NULL DEFAULT 'VIEWER',
    "expires_at" TIMESTAMP(3) NOT NULL,
    "used_at" TIMESTAMP(3),
    "used_by_id" UUID,
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "household_join_codes_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "household_join_codes_code_hash_key" ON "household_join_codes"("code_hash");
CREATE INDEX "household_join_codes_household_id_idx" ON "household_join_codes"("household_id");
CREATE INDEX "household_join_codes_expires_at_idx" ON "household_join_codes"("expires_at");

ALTER TABLE "household_join_codes" ADD CONSTRAINT "household_join_codes_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "households"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "household_join_codes" ADD CONSTRAINT "household_join_codes_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "household_join_codes" ADD CONSTRAINT "household_join_codes_used_by_id_fkey" FOREIGN KEY ("used_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
