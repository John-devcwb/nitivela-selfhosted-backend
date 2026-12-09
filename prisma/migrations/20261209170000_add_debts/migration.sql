-- REC-015: debts & reimbursements (separate module, manual conciliation).
-- Settling never creates income/expense; settlement rows only record the
-- conciliation, optionally linked to an existing transaction.
CREATE TYPE "DebtKind" AS ENUM ('RECEIVABLE', 'PAYABLE');
CREATE TYPE "DebtStatus" AS ENUM ('OPEN', 'PARTIALLY_SETTLED', 'SETTLED', 'CANCELLED');

CREATE TABLE "debts" (
    "id" UUID NOT NULL,
    "household_id" UUID NOT NULL,
    "kind" "DebtKind" NOT NULL,
    "counterparty" VARCHAR(100) NOT NULL,
    "description" VARCHAR(255),
    "amount" DECIMAL(15,2) NOT NULL,
    "settled_amount" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "status" "DebtStatus" NOT NULL DEFAULT 'OPEN',
    "due_date" DATE,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "debts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "debt_settlements" (
    "id" UUID NOT NULL,
    "debt_id" UUID NOT NULL,
    "amount" DECIMAL(15,2) NOT NULL,
    "date" DATE NOT NULL,
    "transaction_id" UUID,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "debt_settlements_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "debts_household_id_idx" ON "debts"("household_id");
CREATE INDEX "debts_household_id_status_idx" ON "debts"("household_id", "status");
CREATE INDEX "debts_household_id_kind_idx" ON "debts"("household_id", "kind");
CREATE INDEX "debt_settlements_debt_id_idx" ON "debt_settlements"("debt_id");
CREATE INDEX "debt_settlements_transaction_id_idx" ON "debt_settlements"("transaction_id");

ALTER TABLE "debts" ADD CONSTRAINT "debts_household_id_fkey"
    FOREIGN KEY ("household_id") REFERENCES "households"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "debt_settlements" ADD CONSTRAINT "debt_settlements_debt_id_fkey"
    FOREIGN KEY ("debt_id") REFERENCES "debts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "debt_settlements" ADD CONSTRAINT "debt_settlements_transaction_id_fkey"
    FOREIGN KEY ("transaction_id") REFERENCES "transactions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
