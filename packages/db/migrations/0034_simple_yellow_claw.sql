CREATE TABLE "data_row_rules" (
	"table_id" uuid NOT NULL,
	"group_id" uuid NOT NULL,
	"field_id" uuid NOT NULL,
	"value" uuid,
	CONSTRAINT "data_row_rules_table_id_group_id_pk" PRIMARY KEY("table_id","group_id")
);
--> statement-breakpoint
ALTER TABLE "data_row_rules" ADD CONSTRAINT "data_row_rules_table_id_data_tables_id_fk" FOREIGN KEY ("table_id") REFERENCES "public"."data_tables"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "data_row_rules" ADD CONSTRAINT "data_row_rules_group_id_permission_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."permission_groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "data_row_rules" ADD CONSTRAINT "data_row_rules_field_id_data_fields_id_fk" FOREIGN KEY ("field_id") REFERENCES "public"."data_fields"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "data_row_rules_group_idx" ON "data_row_rules" USING btree ("group_id");--> statement-breakpoint
CREATE INDEX "data_row_rules_field_idx" ON "data_row_rules" USING btree ("field_id");--> statement-breakpoint
CREATE FUNCTION public.simple_viewer() RETURNS uuid LANGUAGE sql STABLE AS $$
	SELECT nullif(current_setting('simple.user_id', true), '')::uuid
$$;--> statement-breakpoint
-- Các nhóm đang cho người này vào bảng. Lúc ghi thì chỉ tính nhóm được sửa.
CREATE FUNCTION public.simple_grants(viewer uuid, tbl uuid, writing boolean) RETURNS SETOF uuid LANGUAGE sql STABLE AS $$
	SELECT g.group_id
	FROM public.data_tables t
	JOIN public.data_base_groups g ON g.base_id = t.base_id
	JOIN public.permission_groups p ON p.id = g.group_id
	WHERE t.id = tbl AND (NOT writing OR g.level = 'edit')
		AND (p.is_default OR EXISTS (
			SELECT FROM public.permission_group_members m WHERE m.group_id = p.id AND m.user_id = viewer))
$$;--> statement-breakpoint
-- Thấy mọi dòng: chủ sở hữu, quản trị, người tạo bộ, hoặc ở trong một nhóm không kèm quy tắc.
CREATE FUNCTION public.simple_opens_for(viewer uuid, tbl uuid, writing boolean) RETURNS boolean LANGUAGE sql STABLE AS $$
	SELECT EXISTS (SELECT FROM public.users u WHERE u.id = viewer AND u.role IN ('owner', 'admin'))
		OR EXISTS (
			SELECT FROM public.data_tables t JOIN public.data_bases b ON b.id = t.base_id
			WHERE t.id = tbl AND b.created_by = viewer)
		OR EXISTS (
			SELECT FROM public.simple_grants(viewer, tbl, writing) AS g(id)
			WHERE NOT EXISTS (SELECT FROM public.data_row_rules r WHERE r.table_id = tbl AND r.group_id = g.id))
$$;--> statement-breakpoint
CREATE FUNCTION public.simple_writing(tbl uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
	SELECT coalesce(current_setting('simple.writing', true), '') = tbl::text
$$;--> statement-breakpoint
CREATE FUNCTION public.simple_opens(tbl uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
	SELECT public.simple_opens_for(public.simple_viewer(), tbl, public.simple_writing(tbl))
$$;--> statement-breakpoint
-- Những giá trị của cột này mà người đang xem được thấy.
CREATE FUNCTION public.simple_allowed(tbl uuid, field uuid) RETURNS SETOF uuid LANGUAGE sql STABLE AS $$
	SELECT coalesce(r.value, public.simple_viewer())
	FROM public.data_row_rules r
	WHERE r.table_id = tbl AND r.field_id = field
		AND r.group_id IN (SELECT public.simple_grants(public.simple_viewer(), tbl, public.simple_writing(tbl)))
$$;--> statement-breakpoint
-- Ai vướng quy tắc thì phần còn lại của giao dịch chạy bằng vai không sở hữu bảng, nên bị lọc dòng.
CREATE FUNCTION public.simple_enter(viewer uuid) RETURNS boolean LANGUAGE plpgsql AS $$
BEGIN
	PERFORM set_config('simple.user_id', viewer::text, true);
	IF EXISTS (
		SELECT FROM public.data_row_rules r
		JOIN public.permission_groups p ON p.id = r.group_id
		WHERE p.is_default OR EXISTS (
			SELECT FROM public.permission_group_members m WHERE m.group_id = p.id AND m.user_id = viewer)
	) AND NOT EXISTS (
		SELECT FROM public.users u WHERE u.id = viewer AND u.role IN ('owner', 'admin')
	) THEN
		PERFORM set_config('role', 'simple_rows', true);
		RETURN true;
	END IF;
	RETURN false;
END $$;--> statement-breakpoint
-- Xét một dòng cho một người bất kỳ. Chạy bằng quyền chủ bảng nên tự áp quy tắc ở đây.
CREATE FUNCTION public.simple_sees_row(viewer uuid, tbl uuid, rec uuid) RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
	rule record;
	found boolean;
BEGIN
	IF tbl IS NULL OR rec IS NULL THEN RETURN false; END IF;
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
END $$;--> statement-breakpoint
-- Dòng nào còn đó, để phân biệt "đã xóa" với "không được xem". Chỉ trả lại mã đã đưa vào.
CREATE FUNCTION public.simple_alive(tbl uuid, ids uuid[]) RETURNS SETOF uuid
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
	RETURN QUERY EXECUTE format('SELECT id FROM data.%I WHERE id = ANY ($1) AND deleted_at IS NULL',
		't_' || replace(tbl::text, '-', '')) USING ids;
END $$;
