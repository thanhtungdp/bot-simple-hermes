ALTER TABLE "files" ADD COLUMN "content_id" uuid;--> statement-breakpoint
ALTER TABLE "messages" ADD COLUMN "forwarded_from" jsonb;--> statement-breakpoint
CREATE INDEX "files_content_idx" ON "files" USING btree ("content_id") WHERE "files"."content_id" is not null;