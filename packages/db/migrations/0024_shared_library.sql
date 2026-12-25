DROP INDEX "files_search_idx";--> statement-breakpoint
-- Cột này PostgreSQL tự tính nên không khai báo trong schema, giống `messages.search_key`.
ALTER TABLE "files" ADD COLUMN "search_key" text GENERATED ALWAYS AS (simple_search_key("name")) STORED;--> statement-breakpoint
CREATE INDEX "files_sent_idx" ON "files" USING btree ("conversation_id","id") WHERE "files"."message_id" is not null;--> statement-breakpoint
CREATE INDEX "messages_links_idx" ON "messages" USING btree ("conversation_id","id") WHERE "messages"."text" ~ 'https?://';--> statement-breakpoint
CREATE INDEX "files_search_idx" ON "files" USING gin (search_key gin_trgm_ops);