CREATE TABLE "data_view_groups" (
	"view_id" uuid NOT NULL,
	"group_id" uuid NOT NULL,
	CONSTRAINT "data_view_groups_view_id_group_id_pk" PRIMARY KEY("view_id","group_id")
);
--> statement-breakpoint
ALTER TABLE "permission_groups" ADD COLUMN "person_id" uuid;--> statement-breakpoint
ALTER TABLE "data_views" ADD COLUMN "limited" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "data_view_groups" ADD CONSTRAINT "data_view_groups_view_id_data_views_id_fk" FOREIGN KEY ("view_id") REFERENCES "public"."data_views"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "data_view_groups" ADD CONSTRAINT "data_view_groups_group_id_permission_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."permission_groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "data_view_groups_group_idx" ON "data_view_groups" USING btree ("group_id");--> statement-breakpoint
ALTER TABLE "permission_groups" ADD CONSTRAINT "permission_groups_person_id_users_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "permission_groups" ADD CONSTRAINT "permission_groups_person_id_unique" UNIQUE("person_id");--> statement-breakpoint
-- Có nhóm chỉ được cấp vài bảng, nên "không có quy tắc che" chưa đủ để nói là thấy được bảng.
CREATE OR REPLACE FUNCTION public.simple_sees_table(viewer uuid, tbl uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
	SELECT EXISTS (SELECT FROM public.users u WHERE u.id = viewer AND u.role IN ('owner', 'admin'))
		OR EXISTS (
			SELECT FROM public.data_tables t JOIN public.data_bases b ON b.id = t.base_id
			WHERE t.id = tbl AND b.created_by = viewer)
		OR EXISTS (SELECT FROM public.simple_grants(viewer, tbl, false))
$$;
