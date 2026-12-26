ALTER TABLE "conversations" ADD COLUMN "table_id" uuid;--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "record_id" uuid;--> statement-breakpoint
ALTER TABLE "members" ADD COLUMN "hidden" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_table_id_data_tables_id_fk" FOREIGN KEY ("table_id") REFERENCES "public"."data_tables"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "conversations_record_key" ON "conversations" USING btree ("record_id","table_id") WHERE "conversations"."record_id" is not null;--> statement-breakpoint
CREATE INDEX "conversations_table_idx" ON "conversations" USING btree ("table_id") WHERE "conversations"."record_id" is not null;