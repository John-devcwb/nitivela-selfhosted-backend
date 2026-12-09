CREATE TABLE "local_sessions" (
    "token_hash" VARCHAR(64) NOT NULL,
    "user_id" UUID NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "local_sessions_pkey" PRIMARY KEY ("token_hash"),
    CONSTRAINT "local_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "local_sessions_user_id_expires_at_idx" ON "local_sessions"("user_id", "expires_at");
