import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import pg from 'pg'

const MIGRATION_LOCK = 727_001

/**
 * Vai dùng cho giao dịch của người chỉ được xem một phần dòng: đọc ghi như thường nhưng không sở hữu
 * bảng, nên PostgreSQL lọc dòng theo quy tắc. Bản sao lưu không mang theo vai và quyền, vì vậy cấp lại
 * mỗi lần khởi động và sau khi khôi phục.
 */
const ROW_ROLE = `
do $$ begin
  if not exists (select from pg_roles where rolname = 'simple_rows') then
    create role simple_rows nologin;
  end if;
exception when duplicate_object or unique_violation then null;
end $$;
do $$ begin
  if not pg_has_role(current_user, 'simple_rows', 'set') then
    execute format('grant simple_rows to %I with set true', current_user);
  end if;
end $$;
grant usage on schema public, data to simple_rows;
grant select, insert, update, delete on all tables in schema public, data to simple_rows;
grant usage, select on all sequences in schema public, data to simple_rows;
alter default privileges in schema public, data
  grant select, insert, update, delete on tables to simple_rows;
alter default privileges in schema public, data grant usage, select on sequences to simple_rows;`

/** Khóa ở mức cơ sở dữ liệu để hai tiến trình khởi động cùng lúc không nâng cấp chồng nhau. */
export async function runMigrations(url: string, migrationsFolder: string): Promise<void> {
  const client = new pg.Client({ connectionString: url })
  await client.connect()
  try {
    await client.query('select pg_advisory_lock($1)', [MIGRATION_LOCK])
    await migrate(drizzle(client), { migrationsFolder })
    await client.query(ROW_ROLE)
  } finally {
    await client.end()
  }
}
