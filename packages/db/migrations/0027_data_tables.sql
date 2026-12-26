CREATE SCHEMA "data";--> statement-breakpoint
CREATE TABLE "data_base_agents" (
	"base_id" uuid NOT NULL,
	"agent_id" uuid NOT NULL,
	"level" text NOT NULL,
	CONSTRAINT "data_base_agents_base_id_agent_id_pk" PRIMARY KEY("base_id","agent_id")
);
--> statement-breakpoint
CREATE TABLE "data_base_groups" (
	"base_id" uuid NOT NULL,
	"group_id" uuid NOT NULL,
	"level" text NOT NULL,
	CONSTRAINT "data_base_groups_base_id_group_id_pk" PRIMARY KEY("base_id","group_id")
);
--> statement-breakpoint
CREATE TABLE "data_bases" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "data_changes" (
	"id" uuid PRIMARY KEY NOT NULL,
	"table_id" uuid NOT NULL,
	"record_id" uuid NOT NULL,
	"action" text NOT NULL,
	"actor_kind" text NOT NULL,
	"actor_id" uuid,
	"actor_name" text NOT NULL,
	"changes" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "data_fields" (
	"id" uuid PRIMARY KEY NOT NULL,
	"table_id" uuid NOT NULL,
	"name" text NOT NULL,
	"type" text NOT NULL,
	"column" text,
	"options" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"position" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "data_links" (
	"field_id" uuid NOT NULL,
	"from_id" uuid NOT NULL,
	"to_id" uuid NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "data_links_field_id_from_id_to_id_pk" PRIMARY KEY("field_id","from_id","to_id")
);
--> statement-breakpoint
CREATE TABLE "data_tables" (
	"id" uuid PRIMARY KEY NOT NULL,
	"base_id" uuid NOT NULL,
	"name" text NOT NULL,
	"position" integer NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"sweep_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "data_views" (
	"id" uuid PRIMARY KEY NOT NULL,
	"table_id" uuid NOT NULL,
	"name" text NOT NULL,
	"type" text NOT NULL,
	"config" jsonb NOT NULL,
	"position" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "data_base_agents" ADD CONSTRAINT "data_base_agents_base_id_data_bases_id_fk" FOREIGN KEY ("base_id") REFERENCES "public"."data_bases"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "data_base_agents" ADD CONSTRAINT "data_base_agents_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "data_base_groups" ADD CONSTRAINT "data_base_groups_base_id_data_bases_id_fk" FOREIGN KEY ("base_id") REFERENCES "public"."data_bases"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "data_base_groups" ADD CONSTRAINT "data_base_groups_group_id_permission_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."permission_groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "data_bases" ADD CONSTRAINT "data_bases_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "data_changes" ADD CONSTRAINT "data_changes_table_id_data_tables_id_fk" FOREIGN KEY ("table_id") REFERENCES "public"."data_tables"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "data_fields" ADD CONSTRAINT "data_fields_table_id_data_tables_id_fk" FOREIGN KEY ("table_id") REFERENCES "public"."data_tables"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "data_links" ADD CONSTRAINT "data_links_field_id_data_fields_id_fk" FOREIGN KEY ("field_id") REFERENCES "public"."data_fields"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "data_tables" ADD CONSTRAINT "data_tables_base_id_data_bases_id_fk" FOREIGN KEY ("base_id") REFERENCES "public"."data_bases"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "data_tables" ADD CONSTRAINT "data_tables_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "data_views" ADD CONSTRAINT "data_views_table_id_data_tables_id_fk" FOREIGN KEY ("table_id") REFERENCES "public"."data_tables"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "data_base_agents_agent_idx" ON "data_base_agents" USING btree ("agent_id");--> statement-breakpoint
CREATE INDEX "data_base_groups_group_idx" ON "data_base_groups" USING btree ("group_id");--> statement-breakpoint
CREATE INDEX "data_changes_record_idx" ON "data_changes" USING btree ("record_id","id");--> statement-breakpoint
CREATE INDEX "data_fields_table_idx" ON "data_fields" USING btree ("table_id");--> statement-breakpoint
CREATE UNIQUE INDEX "data_fields_name_key" ON "data_fields" USING btree ("table_id",lower("name")) WHERE "data_fields"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX "data_links_to_idx" ON "data_links" USING btree ("to_id","field_id");--> statement-breakpoint
CREATE INDEX "data_tables_base_idx" ON "data_tables" USING btree ("base_id");--> statement-breakpoint
CREATE INDEX "data_views_table_idx" ON "data_views" USING btree ("table_id");