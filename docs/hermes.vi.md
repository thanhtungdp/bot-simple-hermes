# Cài Hermes và nối với Simple

[English](hermes.md)

Simple là nơi mọi người nhắn tin. [Hermes Agent](https://github.com/NousResearch/hermes-agent) là bộ não của các bot. Tài liệu này đi từ một máy trống tới lúc bot trả lời tin đầu tiên.

Simple nối vào **Webapp** của Hermes ở cổng 9120. Bản Hermes cũ gọi phần này là dashboard, ở cổng 9119. Simple nối được cả hai, nhưng Hermes [sắp bỏ dashboard cũ](https://hermesagent.com/docs/user-guide/docker#running-the-dashboard), nên cài mới thì dùng Webapp.

## Cách nhanh nhất: nhờ agent của bạn cài

Mở Claude Code, Codex, Cursor hoặc chính Hermes trên máy chủ, rồi dán đoạn này. Trong Simple cũng có nút chép sẵn đoạn này, đã điền địa chỉ của bạn: **Cài đặt → Kết nối agent → Nối bằng địa chỉ**.

```text
Hãy cài Hermes Agent trên máy chủ này và mở Webapp của nó để tôi nối vào Simple, ứng dụng chat của công ty tôi tại https://chat.congty.vn.

Đọc hướng dẫn này trước rồi làm đúng theo: https://github.com/thanhtungdp/bot-simple-hermes/blob/main/docs/hermes.vi.md

Hỏi tôi ba điều, chờ tôi trả lời rồi mới làm:
1. Simple có chạy trên chính máy này không?
2. Nếu Simple ở máy khác: tên miền phụ nào dành cho Hermes, và IP của máy chạy Simple là gì?
3. Tôi dùng nhà cung cấp mô hình nào? Đừng xin khóa API trong khung chat này.

Quy tắc bắt buộc:
- Máy đã có Hermes thì dùng tiếp bản đó. Không cài lại, không xóa dữ liệu, sao lưu config.yaml trước khi sửa.
- Dùng Webapp ở cổng 9120. Không bật dashboard cũ ở cổng 9119, vì Hermes sắp bỏ.
- Không bao giờ mở cổng 9120 thẳng ra internet. Chỉ đi qua HTTPS.
- Không in mật khẩu, khóa API hay nội dung file .env ra màn hình.
- Hỏi tôi trước khi sửa tường lửa, Nginx, Caddy hoặc bất cứ thứ gì đang chạy sẵn.

Việc cần làm:
1. Kiểm tra máy có Docker, Hermes, Nginx hay Caddy chưa, và cổng 80, 443, 9120 có ai dùng chưa. Kể lại cho tôi.
2. Cài Hermes nếu chưa có, theo "Cách A" khi Simple ở cùng máy, hoặc "Cách B" khi ở máy khác.
3. Bảo tôi tự chạy lệnh chọn mô hình và nhập khóa trong terminal. Chờ tôi báo xong.
4. Bật Webapp, đặt tài khoản tên simple với mật khẩu ngẫu nhiên lưu trong file chỉ chủ máy đọc được, rồi khởi động lại Hermes.
5. Với cách B: cấu hình HTTPS, và chỉ cho IP của máy chạy Simple đi vào.
6. Kiểm tra theo mục "Kiểm tra trước khi nối" của hướng dẫn. Bước nào sai thì sửa xong mới đi tiếp.

Khi xong, chỉ trả lời tôi: địa chỉ để dán vào Simple, tên đăng nhập, lệnh để tôi tự xem mật khẩu, và những gì bạn đã thay đổi trên máy.
```

Agent có quyền chạy lệnh trên máy chủ của bạn. Hãy đọc từng lệnh trước khi cho phép, và đừng dán mật khẩu hay khóa API vào khung chat với nó.

## Chọn cách nối

|                        | Cách A: cùng máy với Simple | Cách B: máy khác                           |
| ---------------------- | --------------------------- | ------------------------------------------ |
| Khi nào dùng           | Mới bắt đầu, một VPS là đủ  | Hermes đã có sẵn, hoặc cần máy mạnh riêng  |
| Mở ra internet         | Không                       | Có, qua HTTPS và chỉ cho IP của Simple     |
| Cần tên miền           | Không                       | Một tên miền phụ, ví dụ `hermes.congty.vn` |
| Địa chỉ dán vào Simple | `http://hermes:9120`        | `https://hermes.congty.vn`                 |

Hermes nằm trên Mac mini hay máy trong văn phòng thì xem [Mac mini, máy văn phòng, máy sau modem](#mac-mini-máy-văn-phòng-máy-sau-modem), chỉ cần dán một lệnh.

Nên chọn cách A nếu được. Ai đăng nhập được Webapp là điều khiển được toàn bộ máy của Hermes: đọc file, chạy lệnh, dùng khóa API. Không mở ra internet thì không ai thử đăng nhập được.

Kết nối vào máy chủ bằng SSH. Đừng dùng khung terminal trên trang web của nhà cung cấp VPS, vì nhiều khung dán sai dấu `:` và `@`.

## Cách A: cùng máy với Simple

Đã thử với Simple cài bằng `install.sh`, chạy bằng Docker.

**1. Tạo thư mục và file cấu hình**

```bash
mkdir -p /opt/hermes && cd /opt/hermes
cat > compose.yaml <<'YAML'
name: hermes
services:
  hermes:
    image: nousresearch/hermes-agent
    command: gateway run
    restart: unless-stopped
    volumes:
      - ./data:/opt/data
    networks: [simple]
networks:
  simple:
    external: true
    name: simple_default
YAML
```

Hermes vào chung mạng Docker với Simple nên hai bên thấy nhau. File này không có dòng `ports`, vì vậy bên ngoài không vào được.

**2. Chọn mô hình và nhập khóa**

```bash
docker compose run --rm hermes setup
```

Trả lời các câu hỏi trên màn hình. Khóa được lưu trong `/opt/hermes/data`, không đi qua Simple. Phần nối Telegram, Discord có thể bỏ qua.

**3. Bật Webapp**

```bash
docker compose up -d
docker compose exec hermes hermes config set webapp.enabled true
docker compose exec hermes hermes config set webapp.host 0.0.0.0
docker compose exec hermes hermes config set webapp.port 9120
```

`0.0.0.0` ở đây là mọi địa chỉ bên trong mạng Docker, không phải internet.

**4. Đặt mật khẩu**

```bash
(umask 077; openssl rand -base64 24 > simple-password.txt)
docker compose exec -T hermes hermes webapp password --username simple --password-stdin < simple-password.txt
docker compose restart hermes
```

Hermes chỉ giữ bản mã hóa một chiều của mật khẩu. Xem mật khẩu bằng `cat /opt/hermes/simple-password.txt`. Nối xong thì cất vào trình quản lý mật khẩu rồi xóa file.

Chờ khoảng một phút, làm phần [Kiểm tra trước khi nối](#kiểm-tra-trước-khi-nối), rồi sang [Nối trong Simple](#nối-trong-simple).

### Hermes cài thẳng trên máy, không dùng Docker

Simple nằm trong Docker nên không thấy `127.0.0.1` của máy. Cho Webapp nghe ở địa chỉ mà chỉ các container trên máy này tới được:

```bash
IP=$(docker network inspect simple_default -f '{{(index .IPAM.Config 0).Gateway}}')
hermes config set webapp.enabled true
hermes config set webapp.host "$IP"
hermes config set webapp.port 9120
hermes webapp password --username simple
hermes gateway restart
echo "Địa chỉ dán vào Simple: http://$IP:9120"
```

Máy có bật tường lửa `ufw` thì cho riêng mạng của Simple đi vào:

```bash
ufw allow from "$(docker network inspect simple_default -f '{{(index .IPAM.Config 0).Subnet}}')" to any port 9120 proto tcp
```

## Cách B: Hermes ở máy khác, qua HTTPS

**1. Chuẩn bị**

- Tạo bản ghi DNS loại A cho `hermes.congty.vn`, trỏ về IP của máy Hermes. Nếu dùng Cloudflare thì để đám mây màu xám (DNS only), nếu không thì phần chặn theo IP ở bước 2 sẽ thấy IP của Cloudflare.
- Mở cổng 80 và 443 trên tường lửa, thêm cổng 443 loại UDP cho HTTP/3. **Không mở cổng 9120.**
- Lấy IP của máy chạy Simple. Chạy lệnh này trên máy đó: `curl -4 https://api.ipify.org`

**2. Tạo file cấu hình trên máy Hermes**

```bash
mkdir -p /opt/hermes && cd /opt/hermes
cat > compose.yaml <<'YAML'
name: hermes
services:
  hermes:
    image: nousresearch/hermes-agent
    command: gateway run
    restart: unless-stopped
    volumes:
      - ./data:/opt/data
    networks: [web]
  caddy:
    image: caddy:2
    restart: unless-stopped
    ports: ["80:80", "443:443", "443:443/udp"]
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile:ro
      - caddy:/data
    networks: [web]
volumes:
  caddy:
networks:
  web:
    ipam:
      config:
        - subnet: 172.30.90.0/24
YAML
cat > Caddyfile <<'CADDY'
hermes.congty.vn {
	@stranger not remote_ip 203.0.113.10
	respond @stranger 403
	reverse_proxy hermes:9120
}
CADDY
```

Sửa `hermes.congty.vn` thành tên miền của bạn và `203.0.113.10` thành IP của máy chạy Simple. Muốn tự mở Webapp bằng trình duyệt thì thêm IP của bạn, cách nhau một dấu cách.

Hermes [khuyên không mở Webapp chỉ có mật khẩu ra internet](https://hermesagent.com/docs/user-guide/features/webapp-auth#username-password). Dòng chặn IP là để người lạ không tới được trang đăng nhập, nên đừng bỏ nó đi.

**3. Chọn mô hình và nhập khóa**

```bash
docker compose run --rm hermes setup
```

**4. Bật Webapp sau HTTPS**

```bash
docker compose up -d
docker compose exec hermes hermes config set webapp.enabled true
docker compose exec hermes hermes config set webapp.host 0.0.0.0
docker compose exec hermes hermes config set webapp.port 9120
docker compose exec hermes hermes config set webapp.public_url https://hermes.congty.vn
docker compose exec hermes hermes config set dashboard.trusted_proxies '["172.30.90.0/24"]'
```

`trusted_proxies` là mạng riêng giữa Caddy và Hermes trong file cấu hình ở trên. Nhờ dòng này Hermes biết trình duyệt đang đi qua HTTPS.

**5. Đặt mật khẩu**

```bash
(umask 077; openssl rand -base64 24 > simple-password.txt)
docker compose exec -T hermes hermes webapp password --username simple --password-stdin < simple-password.txt
docker compose restart hermes
```

### Máy đã có Nginx hoặc Caddy

Bỏ phần `caddy` trong `compose.yaml`, và cho Hermes nghe ở cổng nội bộ bằng dòng `ports: ["127.0.0.1:9120:9120"]`. Với Docker, proxy trên máy đi vào container từ địa chỉ `172.30.90.1`, vẫn nằm trong `trusted_proxies` ở bước 4.

Hermes cài thẳng trên máy thì đặt `webapp.host` là `127.0.0.1` và không cần `trusted_proxies`.

Caddy:

```caddyfile
hermes.congty.vn {
	@stranger not remote_ip 203.0.113.10
	respond @stranger 403
	reverse_proxy 127.0.0.1:9120
}
```

Nginx, đặt trong khối `server` đã có chứng chỉ HTTPS:

```nginx
location / {
    allow 203.0.113.10;
    deny all;
    proxy_pass http://127.0.0.1:9120;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_set_header X-Forwarded-Proto https;
    proxy_read_timeout 1h;
    client_max_body_size 100m;
}
```

Thiếu hai dòng `Upgrade` và `Connection` thì trình duyệt mở được địa chỉ nhưng Simple không nối được.

### Không có IP công khai

Dùng [Cloudflare Tunnel](https://hermesagent.com/docs/user-guide/docker#webapp-behind-a-proxy) và trỏ tên miền về `http://hermes:9120`. Tạo một quy tắc WAF chỉ cho IP của Simple đi vào. Đừng bật trang đăng nhập Cloudflare Access cho tên miền này, vì Simple không vượt qua được trang đó.

## Mac mini, máy văn phòng, máy sau modem

Hermes cài trên máy không có địa chỉ công khai thì dùng Simple Connector. Máy đó tự gọi ra Simple, nên không cần tên miền, IP tĩnh, mở cổng hay cài Tailscale.

Cần có:

- Simple chạy ở một địa chỉ `https://` mà máy đó mở được.
- macOS 13.5 trở lên hoặc Linux, và Hermes đã chạy được trên máy.

Các bước:

1. Trong Simple, vào **Cài đặt → Kết nối agent → Thêm máy**, đặt tên cho máy.
2. Chép lệnh Simple đưa ra, dán vào Terminal của máy đó. Dùng đúng tài khoản đang chạy Hermes. Mỗi lệnh dùng được một lần, trong 15 phút.
3. Màn hình tự chuyển khi máy nối xong. Chọn profile rồi tạo bot.

Chat, file, gọi thoại và tạo bot đều đi qua đường này. Xem màn hình bot chỉ có khi máy chạy Linux, vì Hermes chưa hỗ trợ phần đó trên macOS.

**Máy tắt hoặc mất mạng:** tin gửi cho bot được giữ lại, máy bật lên là bot trả lời tiếp. Để Mac luôn trực, tắt chế độ ngủ trong **System Settings → Energy** và bật tự đăng nhập, vì Connector chạy khi tài khoản đó đăng nhập.

**Bảo mật:** Hermes vẫn chỉ nghe trong máy. Connector chỉ chuyển lời gọi tới Hermes, không mở phần nào khác của máy. Tuy vậy, ai quản lý bot trong Simple thì điều khiển được Hermes trên máy đó, giống như khi nối bằng địa chỉ. Bấm **Ngắt máy** là kết nối dừng ngay và khóa cũ hết hiệu lực.

Gỡ khỏi máy:

```bash
~/.simple-connector/node/bin/node ~/.simple-connector/connector.cjs uninstall
```

Có sự cố thì xem nhật ký ở `~/.simple-connector/connector.log` trên Mac, hoặc `journalctl --user -u simple-connector` trên Linux.

## Kiểm tra trước khi nối

```bash
docker compose exec hermes hermes webapp --status
```

Phải thấy `Serving at http://127.0.0.1:9120`. Đó là cách Hermes nhìn từ bên trong container, không phải lỗi. Nếu thấy `still starting` thì chờ thêm một phút.

Rồi thử từ máy chạy Simple:

```bash
# Cách A
docker compose -f /opt/simple/compose.yaml exec api node -e "fetch('http://hermes:9120/api/auth/providers').then(async r=>console.log(r.status, await r.text()))"

# Cách B
curl https://hermes.congty.vn/api/auth/providers
```

Kết quả đúng có `"name":"basic"` và `"supports_password":true`.

Với cách B, thử thêm từ một mạng khác, ví dụ điện thoại tắt Wi-Fi: mở `https://hermes.congty.vn` phải thấy trang trống báo lỗi 403, và `http://IP-máy-Hermes:9120` phải không mở được.

## Nối trong Simple

1. Vào **Cài đặt → Kết nối agent → Nối bằng địa chỉ**.
2. Dán địa chỉ, gõ tên đăng nhập `simple` và mật khẩu. Simple chỉ dùng mật khẩu một lần để đăng nhập, không lưu lại.
3. Đặt tên cho bot đầu tiên rồi nhắn thử một câu.

Muốn thêm bot thì gõ `/bot` kèm điều bạn cần, ví dụ `/bot ba bot kế toán, kho, chăm sóc khách hàng`. Simple tự tạo profile riêng trên Hermes cho từng bot.

## Đổi mô hình cho từng bot

Vào cài đặt của bot, mở mục **Mô hình** rồi bấm mô hình muốn dùng. Danh sách gồm các nhà cung cấp đã khai báo trên Hermes. Thêm nhà cung cấp mới thì chạy lệnh này trên máy Hermes:

```bash
docker compose exec hermes hermes model              # profile mặc định
docker compose exec hermes hermes -p bot-kho model   # riêng profile bot-kho
```

## Đang dùng dashboard cũ ở cổng 9119

Vẫn chạy bình thường với Simple, chưa cần đổi ngay. Khi muốn chuyển, làm theo [hướng dẫn chuyển của Hermes](https://hermesagent.com/docs/user-guide/docker#moving-a-dashboard-backend-to-the-gateway) và giữ nguyên địa chỉ cũ. Sau đó vào **Cài đặt → Kết nối agent**, bấm **Đăng nhập lại**. Bot và tin nhắn trong Simple giữ nguyên.

## Cập nhật và sao lưu

```bash
cd /opt/hermes
docker compose pull && docker compose up -d
tar czf hermes-backup-$(date +%F).tgz data
```

Thư mục `data` có trí nhớ, skill, profile và cả khóa API. Cất bản sao lưu ở nơi riêng tư.

## Lỗi thường gặp

| Bạn thấy                                              | Nguyên nhân và cách sửa                                                                 |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Không kết nối được tới Hermes                         | Hermes chưa khởi động xong, chờ một phút. Nếu vẫn vậy, chạy phần Kiểm tra trước khi nối |
| Địa chỉ này không phải trang dashboard của Hermes     | Sai cổng, hoặc IP của Simple bị chặn (403). Xem lại IP trong `Caddyfile`                |
| Dashboard này chưa bật đăng nhập bằng tên và mật khẩu | Chưa chạy lệnh đặt mật khẩu, hoặc chưa khởi động lại Hermes sau khi đặt                 |
| Sai tên hoặc mật khẩu Hermes                          | Tên phải là `simple`. Đặt lại mật khẩu bằng lệnh ở bước đặt mật khẩu rồi khởi động lại  |
| Hermes báo thử quá nhiều lần                          | Hermes khóa một phút sau 10 lần sai. Chờ rồi thử lại                                    |
| Mở địa chỉ được, Simple vẫn báo không kết nối được    | Proxy không chuyển WebSocket. Với Nginx, thêm hai dòng `Upgrade` và `Connection`        |
| Bot trả lời lỗi mô hình                               | Thiếu khóa hoặc hết tiền. Chạy `docker compose exec hermes hermes model`                |
| Trang trình duyệt báo 502                             | `webapp.host` vẫn là `127.0.0.1`. Trong Docker phải là `0.0.0.0`                        |
| Phiên đăng nhập Hermes đã hết                         | Mật khẩu vừa đổi, hoặc Hermes cài lại. Bấm Đăng nhập lại trong Cài đặt                  |

## Tài liệu của Hermes

- [Chạy bằng Docker](https://hermesagent.com/docs/user-guide/docker)
- [Đăng nhập Webapp](https://hermesagent.com/docs/user-guide/features/webapp-auth)
- [Nhà cung cấp mô hình](https://hermesagent.com/docs/integrations/providers)
