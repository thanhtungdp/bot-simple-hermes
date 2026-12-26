CREATE TABLE "data_automation_runs" (
	"id" uuid PRIMARY KEY NOT NULL,
	"automation_id" uuid NOT NULL,
	"cause" text NOT NULL,
	"test" boolean DEFAULT false NOT NULL,
	"record_ids" jsonb,
	"status" text DEFAULT 'pending' NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	"error" text,
	"attempts" integer DEFAULT 0 NOT NULL,
	"next_attempt_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "data_automations" (
	"id" uuid PRIMARY KEY NOT NULL,
	"table_id" uuid NOT NULL,
	"name" text NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"trigger" jsonb NOT NULL,
	"filter" jsonb NOT NULL,
	"actions" jsonb NOT NULL,
	"owner_id" uuid,
	"next_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "data_automation_runs" ADD CONSTRAINT "data_automation_runs_automation_id_data_automations_id_fk" FOREIGN KEY ("automation_id") REFERENCES "public"."data_automations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "data_automations" ADD CONSTRAINT "data_automations_table_id_data_tables_id_fk" FOREIGN KEY ("table_id") REFERENCES "public"."data_tables"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "data_automations" ADD CONSTRAINT "data_automations_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "data_automation_runs_cause_key" ON "data_automation_runs" USING btree ("automation_id","cause");--> statement-breakpoint
CREATE INDEX "data_automation_runs_time_idx" ON "data_automation_runs" USING btree ("automation_id","created_at");--> statement-breakpoint
CREATE INDEX "data_automation_runs_due_idx" ON "data_automation_runs" USING btree ("next_attempt_at") WHERE "data_automation_runs"."status" = 'pending';--> statement-breakpoint
CREATE INDEX "data_automations_table_idx" ON "data_automations" USING btree ("table_id");--> statement-breakpoint
CREATE INDEX "data_automations_due_idx" ON "data_automations" USING btree ("next_at") WHERE "data_automations"."enabled";