<div align="center">

<img src="apps/web/public/icon.svg" width="88" alt="Logo Simple">

# Simple

**Ứng dụng chat nhóm nơi AI là đồng nghiệp, không phải một khung phụ bên lề.**

Nhắn cho bot như nhắn cho người cùng công ty. Bot làm việc, hỏi lại trước những việc rủi ro, rồi gửi file hoàn chỉnh ngay trong cuộc trò chuyện.

Cài trên máy chủ của bạn · Dữ liệu là của bạn · Tiếng Việt và tiếng Anh

[Cài đặt](#cài-lên-máy-chủ) · [Theme](#theme) · [Tính năng](#dùng-được-ngay-hôm-nay) · [Triết lý](#triết-lý) · [Kiến trúc](#kiến-trúc) · [Lộ trình](#lộ-trình) · [English](README.md)

<img src="docs/images/hero-vi.jpg" alt="Simple trên máy tính và điện thoại: bot gửi báo giá kèm file Excel">

</div>

## Vì sao có Simple

Nhiều công ty đã có AI agent, nhưng nó nằm trong terminal, trong dashboard, hoặc trong một tab trình duyệt chỉ một người mở. Simple đưa agent vào đúng nơi mọi người đang làm việc: khung chat.

- **Nói một câu, nhận kết quả.** "Làm báo giá 3 mẫu cửa cho chị Lan, gửi kèm file Excel." Bot trả lời có số liệu, có file.
- **Bạn luôn là người quyết định.** Trước khi chạy một lệnh rủi ro, bot dừng lại hỏi. Bạn duyệt hoặc từ chối bằng một lần chạm.
- **Thấy bot đang làm gì.** Từng bước đều hiện ra, muốn dừng lúc nào cũng được.
- **Không ai phải học công cụ mới.** Biết nhắn tin là biết dùng Simple.

## Triết lý

**Con người và AI trao đổi đơn giản, hiệu quả và được việc.** Mọi lựa chọn trong Simple đều quay về câu đó.

1. **Quen trước, mới sau.** Trải nghiệm như Slack, Teams, WhatsApp mà ai cũng biết dùng. AI là thứ được thêm vào, cách nhắn tin thì giữ nguyên.
2. **Bot là một thành viên.** Bot có tên, có gương mặt, có việc phụ trách, và nhận việc bằng tin nhắn như mọi người.
3. **Con người quyết định.** Bot làm, người duyệt. Bot không bao giờ tự cấp quyền hay tự duyệt việc của chính nó.
4. **Phải ra được việc.** Kết quả là số liệu và file dùng được ngay, xem được ngay, không phải một đoạn văn để chép đi chỗ khác.
5. **Nhanh và mượt là tính năng.** Mở lên là thấy tin, mất mạng vẫn đọc và viết được.
6. **Của bạn thật sự.** Một bộ cài, chạy trên máy chủ của bạn, không khóa vào một loại agent nào.

## Dùng được ngay hôm nay

Bản 0.14 đã chạy trọn vẹn, từ lúc cài tới lúc nhận file. Đã đo với 100 người cùng dùng, 300 nhóm và hơn 3 triệu tin
(một năm dữ liệu) trên hai nhân xử lý: 95% lần mở nhóm xong trong 0,07 giây.

|                              |                                                                                                             |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------- |
| **Chat với bot**             | Nhắn riêng từng bot, thấy chữ hiện dần, có bảng và định dạng, dừng hoặc làm lại được                        |
| **Nhắn riêng đồng nghiệp**   | Trò chuyện 1:1 giữa hai người, có file, bảng tin và tìm kiếm như với bot                                    |
| **Giữ, vuốt để trả lời**     | Giữ vào tin để thả cảm xúc, trích dẫn, sao chép. Vuốt ngang để trả lời ngay                                 |
| **Bôi đen để hỏi thêm**      | Chọn một đoạn trong tin để lưu ghi chú, hoặc hỏi thêm trong luồng riêng                                     |
| **Topic**                    | Chia nhóm hoặc chat riêng với bot thành nhiều topic như Telegram, mỗi topic có số chưa đọc và tắt báo riêng |
| **Biết bot đã nhận việc**    | Bot thả tim khi nhận tin, đổi thành like khi trả lời xong. Mỗi bot chọn được kiểu riêng                     |
| **Gọi thoại với bot**        | Nói như gọi điện, bot trả lời bằng giọng. Miễn phí, hoặc liền mạch khi Hermes có GPT-Live                   |
| **Màn hình của bot**         | Xem trực tiếp bot làm việc trên máy tính của nó, cầm chuột làm hộ khi cần rồi trả lại                       |
| **Tin thoại**                | Thu tới 10 phút, nghe lại nhanh 1,5x hoặc 2x. Bot đọc được khi Hermes có nhận giọng nói                     |
| **Duyệt lệnh**               | Bot xin phép trước việc rủi ro và hỏi lại khi chưa rõ                                                       |
| **File hai chiều**           | Gửi file cho bot và nhận file bot làm ra, mặc định tới 100 MB mỗi file                                      |
| **Xem file tại chỗ**         | Ảnh, PDF, Excel, CSV, Markdown, văn bản, âm thanh và video, không cần rời khung chat                        |
| **Duyệt trước khi gửi**      | File bot làm ra có thể chờ "Duyệt và gửi", hoặc trả lại kèm lời dặn cần sửa chỗ nào                         |
| **Bảng tin của nhóm**        | Ghim tin, nhắc hẹn, ghi chú, bình chọn, và mọi ảnh, file, link gom về một chỗ                               |
| **Kho lưu trữ**              | Tìm lại ảnh, file, link theo tên, loại, người gửi và ngày gửi                                               |
| **Tin tự xóa**               | Tự dọn sau 1, 7 hoặc 90 ngày. Tắt báo hay ghim cuộc trò chuyện cho riêng mình                               |
| **Dịch ngay trong chat**     | Đọc mọi tin bằng ngôn ngữ của mình, do bot dịch                                                             |
| **Chỉnh từng bot**           | Chọn skill, cách nhớ, và cách xử lý tin mới khi đang bận                                                    |
| **Nhóm quyền tự tạo**        | Ai được tạo kênh, dùng bot, duyệt việc, quản lý người, rồi xem thử app bằng quyền đó                        |
| **Mang tên công ty bạn**     | Đặt tên và logo tổ chức, hiện ở màn hình đăng nhập và trong app                                             |
| **Tự vận hành**              | Sao lưu mỗi đêm, trang Hệ thống, nút cập nhật, email lời mời và lấy lại mật khẩu                            |
| **Cảm xúc và tìm kiếm**      | Thả cảm xúc, tìm mọi tin nhắn dù gõ có dấu hay không, bấm là tới đúng tin                                   |
| **Dễ đọc**                   | Bốn cỡ chữ, bốn kiểu chữ, chữ đậm và nền rõ, lưu theo tài khoản                                             |
| **Hình nền chat**            | Mười hai hình nền nhẹ, chọn chung hoặc riêng cho từng nhóm, từng bot                                        |
| **Mất mạng vẫn dùng**        | Mở lại tin cũ khi không có mạng. Tin và file chưa gửi sẽ tự gửi sau                                         |
| **Đang dở đâu, về đúng đó**  | Quay lại nhóm nào cũng đứng đúng tin đang đọc, đúng topic và luồng đang mở                                  |
| **Vừa mọi màn hình**         | Điện thoại, máy tính bảng, máy tính, và máy gập như Galaxy Z Fold, Surface Duo                              |
| **Token cho từng bot**       | Báo biến động số dư, đơn mới vào nhóm, topic hoặc cá nhân, gọi như Telegram Bot API                         |
| **Nối với hệ thống của bạn** | REST API có tài liệu OpenAPI, máy chủ MCP và webhook hai chiều                                              |

<img src="docs/images/files-vi.jpg" alt="Simple trên máy gập và màn hình xem file Excel">

## Theme

Mỗi nhóm đã quen một ứng dụng chat. Simple được thiết kế để nhìn là thấy quen, với chín giao diện thuộc hai kiểu:

|                    | Tối giản: phẳng, dịu mắt, dễ đọc | Liquid: kính mờ, có chiều sâu |
| ------------------ | -------------------------------- | ----------------------------- |
| **Trung tính**     | **Đã dùng được**                 |                               |
| **Kiểu WhatsApp**  | **Đã dùng được**                 | **Đã dùng được**              |
| **Kiểu Zalo**      | **Đã dùng được**                 | **Đã dùng được**              |
| **Kiểu Messenger** | **Đã dùng được**                 | **Đã dùng được**              |
| **Kiểu Telegram**  | **Đã dùng được**                 | **Đã dùng được**              |

Mỗi người tự chọn trong Cài đặt, và theme đi theo tài khoản trên mọi thiết bị. Trung tính, kiểu Zalo, Messenger và Telegram:

<img src="docs/images/themes-preview.jpg" alt="Theme Trung tính, kiểu Zalo, Messenger và Telegram">

Bốn theme Liquid:

<img src="docs/images/themes-liquid.jpg" alt="Theme Liquid kiểu Zalo, WhatsApp, Messenger và Telegram">

Mọi màu sắc nằm trong một gói dùng chung, nên thêm theme chỉ là khai báo một danh sách ngắn các giá trị, không phải thiết kế lại. Muốn dùng màu thương hiệu của công ty? Bắt đầu từ [`packages/brand/src/flat.ts`](packages/brand/src/flat.ts).

## Chạy cùng Hermes Agent

Nối Simple với dashboard [Hermes](https://github.com/NousResearch/hermes-agent) bằng địa chỉ và tài khoản của bạn. Tạo bao nhiêu bot tùy ý, mỗi bot có tên, gương mặt và profile Hermes riêng. Simple không lưu mật khẩu Hermes.

Agent được nối qua một lớp chuyển đổi, nên có thể thêm loại agent khác mà không phải sửa phần chat.

## Tự động nhắn tin bằng token của bot

Mỗi bot có một token như bot Telegram. Lấy ở **Cài đặt → Kết nối agent**, chọn bot, mở **Token để tự động nhắn tin**. Ở đó có sẵn lệnh mẫu và nút gửi thử.

```bash
curl 'https://chat.congty.vn/bot<TOKEN>/sendMessage' \
  -H 'content-type: application/json' \
  -d '{
    "chat_id": "ke.toan@congty.vn",
    "text": "<b>+5.000.000đ</b>\nSố dư: 12.000.000đ",
    "parse_mode": "HTML"
  }'
```

- `chat_id` là mã kênh, mã người dùng hoặc email. Bot phải ở trong kênh đó.
- Thêm `message_thread_id` để gửi vào một topic hoặc một luồng trả lời. Giữ vào topic hoặc tin đó rồi chọn **Chép mã** để lấy số.
- Có `getMe`, `sendMessage`, `sendPhoto`, `sendDocument`, `sendVideo`, `sendAudio` và `sendVoice`. File phải được tải lên thẳng trong lệnh gọi.
- Gửi kèm header `Idempotency-Key` thì gọi lại cũng không bị trùng tin.

## Cài lên máy chủ

Cần một máy Linux có Docker, bộ nhớ từ 2 GB, và một tên miền đã trỏ về máy đó.

```sh
git clone https://github.com/thanhtungdp/bot-simple-hermes.git /opt/simple
sudo /opt/simple/install.sh --domain chat.congty.vn
```

Lệnh này tự tạo khóa, xin HTTPS, chạy mọi thứ rồi in ra link dùng một lần để tạo tài khoản chủ sở hữu. Sau đó vào **Cài đặt**, nối Hermes và tạo bot đầu tiên.

- **Cập nhật:** bấm **Cập nhật** trong Cài đặt, Hệ thống, hoặc chạy lại đúng lệnh đó. Từ bản 0.3 trở về trước, chạy xong thì chạy lại thêm một lần để có nút này.
- **Sao lưu:** tự chạy mỗi đêm vào `/opt/simple/data/backups`. Hãy chép thư mục đó và file `/opt/simple/.env` sang máy khác, vì cần khóa trong `.env` mới khôi phục được. Khôi phục trong Cài đặt, Hệ thống.
- **Email:** không bắt buộc. Nhập máy chủ SMTP trong Cài đặt để gửi lời mời, mã đăng nhập và link lấy lại mật khẩu.
- **Đăng nhập bằng Google, Microsoft:** xem [phần dưới](#đăng-nhập-bằng-google-và-microsoft).
- **Quên mật khẩu mà chưa có email:** chạy `docker compose exec api node dist/cli.js reset-link <email>` trong `/opt/simple` để lấy link đặt lại.
- **Máy đã có Nginx hoặc Caddy:** thêm `--behind-proxy`.
- **Xem mọi lựa chọn:** `install.sh --help`

### Đăng nhập bằng Google và Microsoft

Không bắt buộc. Ai có email trùng với tài khoản trong Simple thì vào được ngay. Email lạ thì không tự tạo được tài khoản, phải được mời trước.

1. Tạo ứng dụng loại **Web** ở [Google Cloud, Credentials](https://console.cloud.google.com/apis/credentials) hoặc [Microsoft Entra, App registrations](https://entra.microsoft.com), rồi khai báo địa chỉ quay lại:
   - Google: `https://chat.congty.vn/auth/callback/google`
   - Microsoft: `https://chat.congty.vn/auth/callback/microsoft`
2. Điền vào `/opt/simple/.env`. Nơi nào đủ mã và khóa thì nút mới hiện:

   ```bash
   GOOGLE_CLIENT_ID=
   GOOGLE_CLIENT_SECRET=
   MICROSOFT_CLIENT_ID=
   MICROSOFT_CLIENT_SECRET=
   MICROSOFT_TENANT_ID=
   ```

3. Chạy `cd /opt/simple && sudo docker compose up -d`.

Dùng tài khoản Microsoft của công ty thì điền `MICROSOFT_TENANT_ID` là **Directory (tenant) ID**. Thiếu mã này, Simple từ chối tài khoản công ty mà Microsoft chưa xác nhận tên miền email, vì công ty khác có thể tự khai email của bạn.

## Dữ liệu là của bạn

- Tin nhắn nằm trong PostgreSQL, file nằm trong kho riêng, đều trên máy chủ của bạn.
- Chỉ thành viên cuộc trò chuyện mới mở được file trong đó.
- Phiên đăng nhập của agent được mã hóa trước khi lưu.
- Log không chứa nội dung tin, mật khẩu hay khóa.

## Lộ trình

- [x] Chat riêng với bot, duyệt lệnh, file, dùng khi mất mạng
- [x] Cài bằng một lệnh
- [x] Năm theme tối giản và màn hình chọn theme
- [x] Bốn theme Liquid
- [x] Thả cảm xúc, tìm trong mọi tin nhắn, chọn cỡ chữ và kiểu chữ
- [x] Kênh nhóm có cả người và bot, gọi bot bằng @, trả lời theo luồng
- [x] Mời đồng nghiệp bằng link, vai trò, khóa tài khoản
- [x] Chọn ai được dùng từng bot và ai duyệt lệnh
- [x] Thông báo đẩy khi bot làm xong hoặc cần duyệt
- [x] Sao lưu và khôi phục, trang Hệ thống, nút cập nhật, email, logo tổ chức
- [x] Bảng tin của nhóm, tin tự xóa, dịch tin
- [x] Skill và trí nhớ của bot, duyệt file, nhóm quyền tự tạo
- [x] Nhắn riêng giữa hai người, tin thoại, token cho từng bot
- [x] Giữ và vuốt tin nhắn, trích dẫn, topic trong nhóm, bot báo đã nhận và đã xong
- [x] Gọi thoại với bot, nói chen vào để ngắt lời
- [x] Xem và điều khiển màn hình của bot
- [x] Gợi ý và cài giúp màn hình bot, gọi thoại khi Hermes chưa có
- [x] Bảng người dùng, chọn bot cho từng người, lịch sử đăng nhập và nhật ký
- [x] Icon nhóm với màu đơn sắc hoặc gradient
- [x] Đăng nhập bằng Google, Microsoft hoặc mã gửi qua email
- [ ] Mini app và sơ đồ trách nhiệm
- [ ] Ứng dụng iOS và Android bằng React Native
- [ ] Nối thêm agent khác ngoài Hermes

## Kiến trúc

Mỗi công ty một bản cài riêng, gói trong Docker Compose và chạy gọn trên một VPS, thiết kế cho khoảng 100 người dùng cùng lúc.

```mermaid
flowchart LR
  Web["Web"] -->|REST, WebSocket| API
  Mobile["iOS, Android<br/>sắp có"] -.-> API
  Systems["Hệ thống của bạn"] -->|REST, MCP, webhook| API
  subgraph VPS["VPS của bạn"]
    API["API"] --> DB[("PostgreSQL")]
    API --> Files[("Garage<br/>kho file")]
    DB <-->|hàng đợi, sự kiện| Worker["Worker"]
    Worker --> Files
    Worker --> Adapter{{"Lớp chuyển đổi"}}
  end
  Adapter --> Hermes["Hermes Agent"]
  Adapter -.-> Other["Agent khác<br/>sắp có"]
```

- **API trả lời ngay, Worker lo việc lâu.** Bot chạy mười phút cũng không làm chat chậm lại. Worker khởi động lại thì nối tiếp đúng việc đang dở.
- **PostgreSQL là nguồn dữ liệu duy nhất.** Tin nhắn, hàng đợi và thời gian thực đều đi qua đó, nên không cần thêm Redis hay Kafka để vận hành.
- **Agent nào cũng nối được.** Phần chat chỉ biết một khuôn chung. Hermes là lớp chuyển đổi đầu tiên, thêm loại khác là viết thêm một gói.
- **Khai báo một lần, dùng mọi nơi.** Mỗi chức năng ở máy chủ là một thao tác. REST, tài liệu OpenAPI, công cụ MCP, kiểm tra quyền và nhật ký đều sinh ra từ đó.
- **Không mất sự kiện.** Dữ liệu, sự kiện và nhật ký được ghi trong cùng một giao dịch, rồi mới gửi ra webhook và màn hình.
- **Phần chung để dùng lại.** Web hôm nay và ứng dụng React Native sau này dùng chung màu sắc, chữ và kiểu dữ liệu.

| Gói                                                  | Giữ gì                                                     |
| ---------------------------------------------------- | ---------------------------------------------------------- |
| [`packages/brand`](packages/brand)                   | Màu, theme, gương mặt bot. Nơi duy nhất được chứa mã màu   |
| [`packages/contracts`](packages/contracts)           | Kiểu dữ liệu, quyền và sự kiện mà máy chủ và app cùng dùng |
| [`packages/i18n`](packages/i18n)                     | Chữ tiếng Việt và tiếng Anh                                |
| [`packages/agent-core`](packages/agent-core)         | Khuôn chung cho mọi loại agent                             |
| [`packages/agent-hermes`](packages/agent-hermes)     | Lớp chuyển đổi cho Hermes                                  |
| [`packages/ui-web`](packages/ui-web)                 | Nút, ô nhập, hộp thoại của bản web                         |
| [`packages/db`](packages/db)                         | Bảng dữ liệu và các bước nâng cấp                          |
| [`apps/server`](apps/server), [`apps/web`](apps/web) | API và Worker, ứng dụng web                                |

Mã được chia thành module có một cửa vào duy nhất, không file nào quá 500 dòng. Hai điều này được máy kiểm tra ở mỗi lần sửa.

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
