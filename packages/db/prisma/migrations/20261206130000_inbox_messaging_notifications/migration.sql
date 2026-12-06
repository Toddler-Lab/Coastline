-- CreateEnum
CREATE TYPE "ConversationSubjectType" AS ENUM ('BOOKING', 'REQUEST', 'COMPLAINT', 'CLAIM');

-- CreateTable
CREATE TABLE "conversations" (
    "id" UUID NOT NULL,
    "subject_type" "ConversationSubjectType" NOT NULL,
    "subject_id" TEXT NOT NULL,
    "tourist_id" UUID NOT NULL,
    "provider_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "messages" (
    "id" UUID NOT NULL,
    "conversation_id" UUID NOT NULL,
    "sender_id" UUID NOT NULL,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "read_at" TIMESTAMPTZ(6),

    CONSTRAINT "messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "link" TEXT,
    "read_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "conversations_tourist_id_updated_at_idx" ON "conversations"("tourist_id", "updated_at");

-- CreateIndex
CREATE INDEX "conversations_provider_id_updated_at_idx" ON "conversations"("provider_id", "updated_at");

-- CreateIndex
CREATE INDEX "conversations_subject_type_subject_id_idx" ON "conversations"("subject_type", "subject_id");

-- Partial unique indexes so one conversation exists per subject and (tourist, provider) pair,
-- including when provider_id is NULL (e.g. desk/admin complaint or claim threads).
CREATE UNIQUE INDEX "conversations_subject_tourist_provider_uniq"
    ON "conversations"("subject_type", "subject_id", "tourist_id", "provider_id")
    WHERE "provider_id" IS NOT NULL;

CREATE UNIQUE INDEX "conversations_subject_tourist_no_provider_uniq"
    ON "conversations"("subject_type", "subject_id", "tourist_id")
    WHERE "provider_id" IS NULL;

-- CreateIndex
CREATE INDEX "messages_conversation_id_created_at_idx" ON "messages"("conversation_id", "created_at");

-- CreateIndex
CREATE INDEX "messages_conversation_id_read_at_idx" ON "messages"("conversation_id", "read_at");

-- CreateIndex
CREATE INDEX "notifications_user_id_created_at_idx" ON "notifications"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "notifications_user_id_read_at_idx" ON "notifications"("user_id", "read_at");

-- AddForeignKey
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_tourist_id_fkey" FOREIGN KEY ("tourist_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "providers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CheckConstraint: non-empty trimmed body and max 2000 characters.
ALTER TABLE "messages"
    ADD CONSTRAINT "messages_body_len_check"
    CHECK (char_length(btrim("body")) >= 1 AND char_length("body") <= 2000);

-- Rollback note:
-- DROP TABLE IF EXISTS "notifications";
-- DROP TABLE IF EXISTS "messages";
-- DROP TABLE IF EXISTS "conversations";
-- DROP TYPE IF EXISTS "ConversationSubjectType";
