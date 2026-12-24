ALTER TABLE "agent_runs" ADD COLUMN "lane" uuid;--> statement-breakpoint
UPDATE "agent_runs" SET "lane" = coalesce("thread_id", "conversation_id");--> statement-breakpoint
ALTER TABLE "agent_runs" ALTER COLUMN "lane" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "agent_runs" ADD COLUMN "merged_into" uuid;--> statement-breakpoint
ALTER TABLE "agents" ADD COLUMN "busy_mode" text DEFAULT 'queue' NOT NULL;--> statement-breakpoint
ALTER TABLE "agents" ADD COLUMN "memory" text DEFAULT 'thread' NOT NULL;