CREATE TABLE "agent_users" (
	"agent_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	CONSTRAINT "agent_users_agent_id_user_id_pk" PRIMARY KEY("agent_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "agents" ADD COLUMN "access" text DEFAULT 'everyone' NOT NULL;--> statement-breakpoint
ALTER TABLE "agents" ADD COLUMN "approver" text DEFAULT 'managers' NOT NULL;--> statement-breakpoint
ALTER TABLE "agent_users" ADD CONSTRAINT "agent_users_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_users" ADD CONSTRAINT "agent_users_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;