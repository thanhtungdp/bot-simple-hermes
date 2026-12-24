<div align="center">

<img src="apps/web/public/icon.svg" width="88" alt="Logo Simple">

# Simple

**Ứng dụng chat nhóm nơi AI là đồng nghiệp, không phải một khung phụ bên lề.**

Nhắn cho bot như nhắn cho người cùng công ty. Bot làm việc, hỏi lại trước những việc rủi ro, rồi gửi file hoàn chỉnh ngay trong cuộc trò chuyện.

Cài trên máy chủ của bạn · Dữ liệu là của bạn · Tiếng Việt và tiếng Anh

[Cài đặt](#cài-lên-máy-chủ) · [Theme](#theme) · [Tính năng](#dùng-được-ngay-hôm-nay) · [Lộ trình](#lộ-trình) · [English](README.md)

<img src="docs/images/hero-vi.jpg" alt="Simple trên máy tính và điện thoại: bot gửi báo giá kèm file Excel">

</div>

## Vì sao có Simple

Nhiều công ty đã có AI agent, nhưng nó nằm trong terminal, trong dashboard, hoặc trong một tab trình duyệt chỉ một người mở. Simple đưa agent vào đúng nơi mọi người đang làm việc: khung chat.

- **Nói một câu, nhận kết quả.** "Làm báo giá 3 mẫu cửa cho chị Lan, gửi kèm file Excel." Bot trả lời có số liệu, có file.
- **Bạn luôn là người quyết định.** Trước khi chạy một lệnh rủi ro, bot dừng lại hỏi. Bạn duyệt hoặc từ chối bằng một lần chạm.
- **Thấy bot đang làm gì.** Từng bước đều hiện ra, muốn dừng lúc nào cũng được.
- **Không ai phải học công cụ mới.** Biết nhắn tin là biết dùng Simple.

## Dùng được ngay hôm nay

Bản 0.1 đã chạy trọn vẹn, từ lúc cài tới lúc nhận file.

|                              |                                                                                      |
| ---------------------------- | ------------------------------------------------------------------------------------ |
| **Chat với bot**             | Nhắn riêng từng bot, thấy chữ hiện dần, có bảng và định dạng, dừng hoặc làm lại được |
| **Duyệt lệnh**               | Bot xin phép trước việc rủi ro và hỏi lại khi chưa rõ                                |
| **File hai chiều**           | Gửi file cho bot và nhận file bot làm ra, mặc định tới 100 MB mỗi file               |
| **Xem file tại chỗ**         | Ảnh, PDF, Excel, CSV, Markdown, văn bản, âm thanh và video, không cần rời khung chat |
| **Mất mạng vẫn dùng**        | Mở lại tin cũ khi không có mạng. Tin và file chưa gửi sẽ tự gửi sau                  |
| **Vừa mọi màn hình**         | Điện thoại, máy tính bảng, máy tính, và máy gập như Galaxy Z Fold, Surface Duo       |
| **Nối với hệ thống của bạn** | REST API có tài liệu OpenAPI, máy chủ MCP và webhook hai chiều                       |

<img src="docs/images/files-vi.jpg" alt="Simple trên máy gập và màn hình xem file Excel">

## Theme

Mỗi nhóm đã quen một ứng dụng chat. Simple được thiết kế để nhìn là thấy quen, với chín giao diện thuộc hai kiểu:

|                    | Tối giản: phẳng, dịu mắt, dễ đọc | Liquid: kính mờ, có chiều sâu |
| ------------------ | -------------------------------- | ----------------------------- |
| **Trung tính**     | **Đã dùng được**                 |                               |
| **Kiểu WhatsApp**  | **Đã dùng được**                 | Trong kế hoạch                |
| **Kiểu Zalo**      | **Đã dùng được**                 | Trong kế hoạch                |
| **Kiểu Messenger** | **Đã dùng được**                 | Trong kế hoạch                |
| **Kiểu Telegram**  | **Đã dùng được**                 | Trong kế hoạch                |

Mỗi người tự chọn trong Cài đặt, và theme đi theo tài khoản trên mọi thiết bị. Trung tính, kiểu Zalo, Messenger và Telegram:

<img src="docs/images/themes-preview.jpg" alt="Theme Trung tính, kiểu Zalo, Messenger và Telegram">

Mọi màu sắc nằm trong một gói dùng chung, nên thêm theme chỉ là khai báo một danh sách ngắn các giá trị, không phải thiết kế lại. Muốn dùng màu thương hiệu của công ty? Bắt đầu từ [`packages/brand/src/themes.ts`](packages/brand/src/themes.ts).

## Chạy cùng Hermes Agent

Nối Simple với dashboard [Hermes](https://github.com/NousResearch/hermes-agent) bằng địa chỉ và tài khoản của bạn. Tạo bao nhiêu bot tùy ý, mỗi bot có tên, gương mặt và profile Hermes riêng. Simple không lưu mật khẩu Hermes.

Agent được nối qua một lớp chuyển đổi, nên có thể thêm loại agent khác mà không phải sửa phần chat.

## Cài lên máy chủ

Cần một máy Linux có Docker, bộ nhớ từ 2 GB, và một tên miền đã trỏ về máy đó.

```sh
git clone https://github.com/thanhtungdp/bot-simple-hermes.git /opt/simple
sudo /opt/simple/install.sh --domain chat.congty.vn
```

Lệnh này tự tạo khóa, xin HTTPS, chạy mọi thứ rồi in ra link dùng một lần để tạo tài khoản chủ sở hữu. Sau đó vào **Cài đặt**, nối Hermes và tạo bot đầu tiên.

- **Cập nhật:** chạy lại đúng lệnh đó.
- **Máy đã có Nginx hoặc Caddy:** thêm `--behind-proxy`.
- **Xem mọi lựa chọn:** `install.sh --help`

## Dữ liệu là của bạn

- Tin nhắn nằm trong PostgreSQL, file nằm trong kho riêng, đều trên máy chủ của bạn.
- Chỉ thành viên cuộc trò chuyện mới mở được file trong đó.
- Phiên đăng nhập của agent được mã hóa trước khi lưu.
- Log không chứa nội dung tin, mật khẩu hay khóa.

## Lộ trình

- [x] Chat riêng với bot, duyệt lệnh, file, dùng khi mất mạng
- [x] Cài bằng một lệnh
- [x] Năm theme tối giản và màn hình chọn theme
- [ ] Bốn theme Liquid
- [ ] Kênh nhóm có cả người và bot
- [ ] Mời đồng nghiệp, vai trò và phân quyền
- [ ] Ứng dụng iOS và Android bằng React Native
- [ ] Nối thêm agent khác ngoài Hermes

## Dành cho lập trình viên

Toàn bộ viết bằng TypeScript: máy chủ dùng Fastify, PostgreSQL và Drizzle, web dùng React và Tailwind, file nằm trong Garage, tất cả chạy bằng Docker Compose.

Chạy thử trên máy mình:

```sh
cp .env.example .env    # điền các mật khẩu và khóa theo hướng dẫn trong file
docker compose up -d --build
docker compose exec api node dist/cli.js setup-link
```

Ứng dụng ở http://localhost:8080, tài liệu API ở `/docs`, file OpenAPI ở `/openapi.json`, máy chủ MCP ở `/mcp`.

Để sửa mã, cần Node 22.12 trở lên, pnpm 10 và một PostgreSQL:

```sh
pnpm install
pnpm dev      # giao diện ở http://localhost:8080, API ở cổng 3000
pnpm check    # lint, cấu trúc mã, kiểu dữ liệu, kiểm thử
```

Kiểm thử tự tạo cơ sở dữ liệu tạm trên máy chủ ở `TEST_DATABASE_URL`, mặc định là `postgresql://postgres:postgres@localhost:5432/postgres`. Quy tắc viết mã nằm trong [CLAUDE.md](CLAUDE.md).

---

<sub>Ảnh chụp dùng dữ liệu mẫu. Simple là dự án độc lập, không liên kết với WhatsApp, Zalo, Messenger, Telegram hay Nous Research.</sub>
