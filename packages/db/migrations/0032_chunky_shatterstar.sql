CREATE TABLE "data_widgets" (
	"id" uuid PRIMARY KEY NOT NULL,
	"base_id" uuid NOT NULL,
	"table_id" uuid NOT NULL,
	"name" text NOT NULL,
	"type" text NOT NULL,
	"config" jsonb NOT NULL,
	"position" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "data_widgets" ADD CONSTRAINT "data_widgets_base_id_data_bases_id_fk" FOREIGN KEY ("base_id") REFERENCES "public"."data_bases"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "data_widgets" ADD CONSTRAINT "data_widgets_table_id_data_tables_id_fk" FOREIGN KEY ("table_id") REFERENCES "public"."data_tables"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "data_widgets_base_idx" ON "data_widgets" USING btree ("base_id");--> statement-breakpoint
CREATE INDEX "data_widgets_table_idx" ON "data_widgets" USING btree ("table_id");