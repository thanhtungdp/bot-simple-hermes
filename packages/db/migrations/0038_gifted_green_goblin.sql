ALTER TABLE "data_base_agents" ADD COLUMN "reads_secret" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "data_fields" ADD COLUMN "sensitivity" text DEFAULT 'normal' NOT NULL;--> statement-breakpoint
ALTER TABLE "data_tables" ADD COLUMN "sensitivity" text DEFAULT 'normal' NOT NULL;