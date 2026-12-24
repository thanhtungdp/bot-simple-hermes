DROP INDEX "messages_search_idx";--> statement-breakpoint
ALTER TABLE "messages" ADD COLUMN "search_key" text GENERATED ALWAYS AS (simple_search_key("text")) STORED;--> statement-breakpoint
CREATE INDEX "messages_search_idx" ON "messages" USING gin (search_key gin_trgm_ops);