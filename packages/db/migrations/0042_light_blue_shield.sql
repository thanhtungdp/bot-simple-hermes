ALTER TABLE "data_changes" ADD COLUMN "unlinked" uuid[];--> statement-breakpoint
ALTER TABLE "data_changes" ADD COLUMN "tx" bigint;--> statement-breakpoint
CREATE INDEX "data_changes_tx_idx" ON "data_changes" USING btree ("table_id","tx") WHERE "data_changes"."tx" is not null;