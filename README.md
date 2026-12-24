# Simple

Ứng dụng chat nơi người và AI agent (trước hết là Hermes) làm việc cùng nhau.

## Cài lên máy chủ

Cần một máy Linux có Docker và từ 2 GB bộ nhớ, và một tên miền đã trỏ về máy đó.

```sh
git clone https://github.com/thanhtungdp/bot-simple-hermes.git /opt/simple
sudo /opt/simple/install.sh --domain chat.congty.vn
```

Lệnh này tự tạo khóa, xin HTTPS, chạy mọi thứ rồi in ra link tạo chủ sở hữu. Chạy lại đúng lệnh đó để
cập nhật. Máy đã có sẵn Nginx hoặc Caddy thì thêm `--behind-proxy`. Xem `install.sh --help`.

## Chạy thử trên máy mình

Cần Docker.

```sh
cp .env.example .env    # điền các mật khẩu và khóa theo hướng dẫn trong file
docker compose up -d --build
docker compose exec api node dist/cli.js setup-link
```

Lệnh cuối in ra một link dùng một lần để tạo chủ sở hữu. Tạo xong, vào Cài đặt, Kết nối agent,
nhập địa chỉ và tài khoản dashboard Hermes để nối bot. Simple không lưu mật khẩu Hermes.

Có tên miền thì đặt `SITE_ADDRESS`, `PUBLIC_URL`, `HTTP_PORT` và `HTTPS_PORT` như ghi trong
`.env.example`, HTTPS được cấp tự động.

- Ứng dụng: http://localhost:8080
- Trang tài liệu API: http://localhost:8080/docs
- Mô tả OpenAPI: http://localhost:8080/openapi.json
- Máy chủ MCP: http://localhost:8080/mcp, dùng cùng khóa API

## Phát triển

Cần Node 22.12 trở lên, pnpm 10 và một PostgreSQL.

```sh
pnpm install
pnpm dev      # giao diện ở http://localhost:8080, API ở cổng 3000
pnpm check    # lint, cấu trúc mã, kiểu dữ liệu, kiểm thử
```

Kiểm thử tự tạo cơ sở dữ liệu tạm trên máy chủ ở `TEST_DATABASE_URL`, mặc định là
`postgresql://postgres:postgres@localhost:5432/postgres`.

Quy tắc viết mã nằm trong [CLAUDE.md](CLAUDE.md), áp dụng cho cả người và AI.
