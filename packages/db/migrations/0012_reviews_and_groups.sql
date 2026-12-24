CREATE TABLE "permission_group_members" (
	"group_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	CONSTRAINT "permission_group_members_group_id_user_id_pk" PRIMARY KEY("group_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "permission_groups" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	"permissions" text[] NOT NULL,
	"agent_ids" uuid[] DEFAULT '{}' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "agents" ADD COLUMN "review_files" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "messages" ADD COLUMN "review_status" text;--> statement-breakpoint
ALTER TABLE "messages" ADD COLUMN "reviewed_by" text;--> statement-breakpoint
ALTER TABLE "messages" ADD COLUMN "reviewed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "permission_group_members" ADD CONSTRAINT "permission_group_members_group_id_permission_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."permission_groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "permission_group_members" ADD CONSTRAINT "permission_group_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "permission_group_members_user_idx" ON "permission_group_members" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "permission_groups_name_key" ON "permission_groups" USING btree (lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX "permission_groups_default_key" ON "permission_groups" USING btree ("is_default") WHERE "permission_groups"."is_default";--> statement-breakpoint
CREATE INDEX "messages_review_idx" ON "messages" USING btree ("id") WHERE "messages"."review_status" = 'waiting';--> statement-breakpoint
INSERT INTO "permission_groups" ("id", "name", "is_default", "permissions") VALUES (gen_random_uuid(), 'default', true, ARRAY['channels.create', 'agents.use']);--> statement-breakpoint
UPDATE "api_keys" SET "permissions" = "permissions" || ARRAY['channels.create', 'agents.use'] WHERE 'chat.write' = ANY("permissions");
