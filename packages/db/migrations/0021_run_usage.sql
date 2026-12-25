ALTER TABLE "agent_runs" ADD COLUMN "model" text;--> statement-breakpoint
ALTER TABLE "agent_runs" ADD COLUMN "input_tokens" bigint;--> statement-breakpoint
ALTER TABLE "agent_runs" ADD COLUMN "cached_tokens" bigint;--> statement-breakpoint
ALTER TABLE "agent_runs" ADD COLUMN "output_tokens" bigint;--> statement-breakpoint
ALTER TABLE "agent_runs" ADD COLUMN "cost_usd" double precision;--> statement-breakpoint
CREATE INDEX "agent_runs_usage_idx" ON "agent_runs" USING btree ("agent_id","created_at");