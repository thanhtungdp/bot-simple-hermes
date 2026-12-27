CREATE TABLE "structure_version" (
	"id" boolean PRIMARY KEY DEFAULT true NOT NULL,
	"version" uuid DEFAULT gen_random_uuid() NOT NULL
);--> statement-breakpoint
INSERT INTO public.structure_version DEFAULT VALUES;--> statement-breakpoint
-- Mỗi giao dịch chỉ đổi mã một lần. Chạy bằng quyền chủ bảng, vì giao dịch có thể đang ở vai bị lọc dòng.
CREATE FUNCTION public.simple_restructured() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
	IF current_setting('simple.restructured', true) IS DISTINCT FROM pg_catalog.pg_current_xact_id()::text THEN
		UPDATE public.structure_version SET version = pg_catalog.gen_random_uuid();
		PERFORM pg_catalog.set_config('simple.restructured', pg_catalog.pg_current_xact_id()::text, true);
	END IF;
	RETURN NULL;
END $$;--> statement-breakpoint
-- Chờ tới lúc ghi xong mới đổi mã, để các giao dịch đang sửa cấu trúc không phải đợi nhau.
CREATE CONSTRAINT TRIGGER data_bases_restructured AFTER INSERT OR DELETE OR UPDATE ON public.data_bases DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.simple_restructured();--> statement-breakpoint
CREATE TRIGGER data_bases_emptied AFTER TRUNCATE ON public.data_bases FOR EACH STATEMENT EXECUTE FUNCTION public.simple_restructured();--> statement-breakpoint
CREATE CONSTRAINT TRIGGER data_base_groups_restructured AFTER INSERT OR DELETE OR UPDATE ON public.data_base_groups DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.simple_restructured();--> statement-breakpoint
CREATE TRIGGER data_base_groups_emptied AFTER TRUNCATE ON public.data_base_groups FOR EACH STATEMENT EXECUTE FUNCTION public.simple_restructured();--> statement-breakpoint
CREATE CONSTRAINT TRIGGER data_base_agents_restructured AFTER INSERT OR DELETE OR UPDATE ON public.data_base_agents DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.simple_restructured();--> statement-breakpoint
CREATE TRIGGER data_base_agents_emptied AFTER TRUNCATE ON public.data_base_agents FOR EACH STATEMENT EXECUTE FUNCTION public.simple_restructured();--> statement-breakpoint
CREATE CONSTRAINT TRIGGER data_tables_restructured AFTER INSERT OR DELETE OR UPDATE ON public.data_tables DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.simple_restructured();--> statement-breakpoint
CREATE TRIGGER data_tables_emptied AFTER TRUNCATE ON public.data_tables FOR EACH STATEMENT EXECUTE FUNCTION public.simple_restructured();--> statement-breakpoint
CREATE CONSTRAINT TRIGGER data_fields_restructured AFTER INSERT OR DELETE OR UPDATE ON public.data_fields DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.simple_restructured();--> statement-breakpoint
CREATE TRIGGER data_fields_emptied AFTER TRUNCATE ON public.data_fields FOR EACH STATEMENT EXECUTE FUNCTION public.simple_restructured();--> statement-breakpoint
CREATE CONSTRAINT TRIGGER data_row_rules_restructured AFTER INSERT OR DELETE OR UPDATE ON public.data_row_rules DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.simple_restructured();--> statement-breakpoint
CREATE TRIGGER data_row_rules_emptied AFTER TRUNCATE ON public.data_row_rules FOR EACH STATEMENT EXECUTE FUNCTION public.simple_restructured();--> statement-breakpoint
CREATE CONSTRAINT TRIGGER data_table_rules_restructured AFTER INSERT OR DELETE OR UPDATE ON public.data_table_rules DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.simple_restructured();--> statement-breakpoint
CREATE TRIGGER data_table_rules_emptied AFTER TRUNCATE ON public.data_table_rules FOR EACH STATEMENT EXECUTE FUNCTION public.simple_restructured();--> statement-breakpoint
CREATE CONSTRAINT TRIGGER data_field_rules_restructured AFTER INSERT OR DELETE OR UPDATE ON public.data_field_rules DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.simple_restructured();--> statement-breakpoint
CREATE TRIGGER data_field_rules_emptied AFTER TRUNCATE ON public.data_field_rules FOR EACH STATEMENT EXECUTE FUNCTION public.simple_restructured();--> statement-breakpoint
CREATE CONSTRAINT TRIGGER data_views_restructured AFTER INSERT OR DELETE OR UPDATE ON public.data_views DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.simple_restructured();--> statement-breakpoint
CREATE TRIGGER data_views_emptied AFTER TRUNCATE ON public.data_views FOR EACH STATEMENT EXECUTE FUNCTION public.simple_restructured();--> statement-breakpoint
CREATE CONSTRAINT TRIGGER data_view_groups_restructured AFTER INSERT OR DELETE OR UPDATE ON public.data_view_groups DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.simple_restructured();--> statement-breakpoint
CREATE TRIGGER data_view_groups_emptied AFTER TRUNCATE ON public.data_view_groups FOR EACH STATEMENT EXECUTE FUNCTION public.simple_restructured();--> statement-breakpoint
CREATE CONSTRAINT TRIGGER permission_groups_restructured AFTER INSERT OR DELETE OR UPDATE ON public.permission_groups DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.simple_restructured();--> statement-breakpoint
CREATE TRIGGER permission_groups_emptied AFTER TRUNCATE ON public.permission_groups FOR EACH STATEMENT EXECUTE FUNCTION public.simple_restructured();--> statement-breakpoint
CREATE CONSTRAINT TRIGGER permission_group_members_restructured AFTER INSERT OR DELETE OR UPDATE ON public.permission_group_members DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.simple_restructured();--> statement-breakpoint
CREATE TRIGGER permission_group_members_emptied AFTER TRUNCATE ON public.permission_group_members FOR EACH STATEMENT EXECUTE FUNCTION public.simple_restructured();--> statement-breakpoint
CREATE CONSTRAINT TRIGGER users_restructured AFTER INSERT OR DELETE OR UPDATE OF name, email, role, disabled_at ON public.users DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.simple_restructured();--> statement-breakpoint
CREATE TRIGGER users_emptied AFTER TRUNCATE ON public.users FOR EACH STATEMENT EXECUTE FUNCTION public.simple_restructured();--> statement-breakpoint
CREATE CONSTRAINT TRIGGER agents_restructured AFTER INSERT OR DELETE OR UPDATE OF name ON public.agents DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.simple_restructured();--> statement-breakpoint
CREATE TRIGGER agents_emptied AFTER TRUNCATE ON public.agents FOR EACH STATEMENT EXECUTE FUNCTION public.simple_restructured();
