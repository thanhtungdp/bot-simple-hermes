# Simple

Ứng dụng chat nơi người và AI agent (trước hết là Hermes) làm việc cùng nhau.

## Chạy toàn bộ hệ thống

Cần Docker.

```sh
cp .env.example .env    # điền POSTGRES_PASSWORD và APP_SECRET
docker compose up -d --build
docker compose exec api node dist/cli.js owner --name "Tên anh" --email ban@congty.vn
```

Lệnh cuối tạo chủ sở hữu và in ra một khóa API đủ quyền.

- Trang tài liệu API: http://localhost:8080/docs
- Mô tả OpenAPI: http://localhost:8080/openapi.json
- Máy chủ MCP: http://localhost:8080/mcp, dùng cùng khóa API

## Phát triển

Cần Node 22.12 trở lên, pnpm 10 và một PostgreSQL.

```sh
pnpm install
pnpm dev
pnpm check    # lint, cấu trúc mã, kiểu dữ liệu, kiểm thử
```

Kiểm thử tự tạo cơ sở dữ liệu tạm trên máy chủ ở `TEST_DATABASE_URL`, mặc định là
`postgresql://postgres:postgres@localhost:5432/postgres`.

Quy tắc viết mã nằm trong [CLAUDE.md](CLAUDE.md), áp dụng cho cả người và AI.
