CREATE TABLE "data_field_rules" (
	"field_id" uuid NOT NULL,
	"group_id" uuid NOT NULL,
	"level" text NOT NULL,
	CONSTRAINT "data_field_rules_field_id_group_id_pk" PRIMARY KEY("field_id","group_id")
);
--> statement-breakpoint
CREATE TABLE "data_table_rules" (
	"table_id" uuid NOT NULL,
	"group_id" uuid NOT NULL,
	"level" text NOT NULL,
	CONSTRAINT "data_table_rules_table_id_group_id_pk" PRIMARY KEY("table_id","group_id")
);
--> statement-breakpoint
ALTER TABLE "data_field_rules" ADD CONSTRAINT "data_field_rules_field_id_data_fields_id_fk" FOREIGN KEY ("field_id") REFERENCES "public"."data_fields"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "data_field_rules" ADD CONSTRAINT "data_field_rules_group_id_permission_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."permission_groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "data_table_rules" ADD CONSTRAINT "data_table_rules_table_id_data_tables_id_fk" FOREIGN KEY ("table_id") REFERENCES "public"."data_tables"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "data_table_rules" ADD CONSTRAINT "data_table_rules_group_id_permission_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."permission_groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "data_field_rules_group_idx" ON "data_field_rules" USING btree ("group_id");--> statement-breakpoint
CREATE INDEX "data_table_rules_group_idx" ON "data_table_rules" USING btree ("group_id");--> statement-breakpoint
-- Các nhóm đang cho người này vào bảng, tính cả mức riêng của nhóm ở bảng đó.
CREATE OR REPLACE FUNCTION public.simple_grants(viewer uuid, tbl uuid, writing boolean) RETURNS SETOF uuid LANGUAGE sql STABLE AS $$
	SELECT g.group_id
	FROM public.data_tables t
	JOIN public.data_base_groups g ON g.base_id = t.base_id
	JOIN public.permission_groups p ON p.id = g.group_id
	LEFT JOIN public.data_table_rules o ON o.table_id = t.id AND o.group_id = g.group_id
	WHERE t.id = tbl AND coalesce(o.level, g.level) <> 'none'
		AND (NOT writing OR coalesce(o.level, g.level) = 'edit')
		AND (p.is_default OR EXISTS (
			SELECT FROM public.permission_group_members m WHERE m.group_id = p.id AND m.user_id = viewer))
$$;--> statement-breakpoint
-- Bảng không bị che với người này. Chưa xét quyền trên bộ dữ liệu.
CREATE FUNCTION public.simple_sees_table(viewer uuid, tbl uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
	SELECT NOT EXISTS (SELECT FROM public.data_table_rules o WHERE o.table_id = tbl AND o.level = 'none')
		OR EXISTS (SELECT FROM public.users u WHERE u.id = viewer AND u.role IN ('owner', 'admin'))
		OR EXISTS (
			SELECT FROM public.data_tables t JOIN public.data_bases b ON b.id = t.base_id
			WHERE t.id = tbl AND b.created_by = viewer)
		OR EXISTS (SELECT FROM public.simple_grants(viewer, tbl, false))
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.simple_sees_row(viewer uuid, tbl uuid, rec uuid) RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
	rule record;
	found boolean;
BEGIN
	IF tbl IS NULL OR rec IS NULL THEN RETURN false; END IF;
	IF NOT public.simple_sees_table(viewer, tbl) THEN RETURN false; END IF;
	IF NOT EXISTS (SELECT FROM public.data_row_rules r WHERE r.table_id = tbl) THEN RETURN true; END IF;
	IF public.simple_opens_for(viewer, tbl, false) THEN RETURN true; END IF;
	FOR rule IN
		SELECT DISTINCT f.column AS name, coalesce(r.value, viewer) AS value
		FROM public.data_row_rules r JOIN public.data_fields f ON f.id = r.field_id
		WHERE r.table_id = tbl AND r.group_id IN (SELECT public.simple_grants(viewer, tbl, false))
	LOOP
		EXECUTE format('SELECT EXISTS (SELECT FROM data.%I WHERE id = $1 AND %I = $2)',
			't_' || replace(tbl::text, '-', ''), rule.name) INTO found USING rec, rule.value;
		IF found THEN RETURN true; END IF;
	END LOOP;
	RETURN false;
END $$;
