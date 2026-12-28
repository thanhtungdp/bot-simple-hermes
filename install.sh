#!/usr/bin/env bash
# Cài Simple lên một máy chủ Linux có Docker. Chạy lại chính lệnh này để cập nhật bản mới.
#
#   sudo ./install.sh --domain chat.congty.vn
#
# Lựa chọn:
#   --prebuilt      tải bản đã dựng sẵn, nhanh hơn và máy không phải tự dựng. Lần sau chạy lại hay
#                   bấm nút Cập nhật thì vẫn dùng bản dựng sẵn.
#   --build         quay lại tự dựng từ mã trên máy này
#   --domain TÊN    tên miền đã trỏ về máy này, HTTPS được cấp tự động.
#                   Bỏ trống thì dùng địa chỉ thử dạng 1-2-3-4.sslip.io.
#   --behind-proxy  máy đã có sẵn Nginx hoặc Caddy ở cổng 80 và 443. Simple chỉ nghe ở
#                   127.0.0.1, cần tự trỏ tên miền vào đó. Bắt buộc có --domain.
#   --port SỐ       cổng nghe khi dùng --behind-proxy, mặc định 8080
#   --dir THƯ_MỤC   nơi đặt mã và cấu hình, mặc định /opt/simple
set -euo pipefail

REPO=https://github.com/thanhtungdp/bot-simple-hermes.git
DIR=/opt/simple
DOMAIN=
PORT=8080
BEHIND_PROXY=false
PREBUILT=
IMAGE=ghcr.io/thanhtungdp/simple

say() { printf '\n==> %s\n' "$*"; }
fail() {
  printf '\nLỗi: %s\n' "$*" >&2
  exit 1
}

ARGS=("$@")
while [ $# -gt 0 ]; do
  case $1 in
    --domain) DOMAIN=${2:?Thiếu tên miền} && shift 2 ;;
    --port) PORT=${2:?Thiếu số cổng} && shift 2 ;;
    --dir) DIR=${2:?Thiếu thư mục} && shift 2 ;;
    --prebuilt) PREBUILT=true && shift ;;
    --build) PREBUILT=false && shift ;;
    --behind-proxy) BEHIND_PROXY=true && shift ;;
    -h | --help) sed -n '2,/^set /{/^set /d;s/^# \{0,1\}//;p}' "$0" && exit 0 ;;
    *) fail "Không hiểu lựa chọn $1. Xem ./install.sh --help" ;;
  esac
done
[[ $DOMAIN =~ ^[A-Za-z0-9.-]*$ ]] || fail "Tên miền chỉ gồm chữ, số, dấu chấm và gạch ngang, không kèm https://"
[[ $DIR =~ ^/[A-Za-z0-9._/-]+$ ]] || fail "Thư mục phải là đường dẫn đầy đủ, chỉ gồm chữ, số, gạch và dấu chấm"
[[ $PORT =~ ^[0-9]+$ ]] || fail "Cổng phải là số"
if $BEHIND_PROXY && [ -z "$DOMAIN" ]; then fail "--behind-proxy cần có --domain"; fi

for tool in git openssl; do
  command -v "$tool" >/dev/null || fail "Máy chưa có $tool. Cài bằng: apt-get install -y git openssl"
done
command -v docker >/dev/null || fail "Máy chưa có Docker. Cách cài: https://docs.docker.com/engine/install/"
docker compose version >/dev/null 2>&1 || fail "Docker chưa có phần Compose v2"
docker info >/dev/null 2>&1 || fail "Không dùng được Docker. Chạy lại bằng sudo"

if [ -n "${SIMPLE_INSTALLER_FRESH:-}" ]; then
  :
elif [ -d "$DIR/.git" ]; then
  say "Lấy bản mới nhất"
  git -C "$DIR" pull --ff-only
else
  say "Tải mã về $DIR"
  git clone "$REPO" "$DIR"
fi
cd "$DIR"
. docker/prebuilt.sh

# Không nói gì thì giữ cách đang dùng.
if [ -z "$PREBUILT" ]; then
  if [ -n "$(read_env SIMPLE_IMAGE)" ]; then PREBUILT=true; else PREBUILT=false; fi
fi
OLD_IMAGE=$(read_env SIMPLE_IMAGE)
IMAGE=${OLD_IMAGE:-$IMAGE}
if $PREBUILT && [ -z "${SIMPLE_INSTALLER_FRESH:-}" ]; then
  say "Tải bản dựng sẵn"
  REVISION=$(prebuilt_latest "$IMAGE") || fail "Không tải được bản dựng sẵn. Chạy lại với --build để tự dựng trên máy này"
  prebuilt_checkout "$REVISION" || fail "Không đưa được $DIR về đúng bản $REVISION"
  export SIMPLE_REVISION=$REVISION
fi

# Từ đây dùng bản install.sh vừa tải, vì cách cài có thể đã đổi.
if [ -z "${SIMPLE_INSTALLER_FRESH:-}" ]; then
  SIMPLE_INSTALLER_FRESH=1 exec bash "$DIR/install.sh" "${ARGS[@]}"
fi

port_busy() { ss -Hltn "sport = :$1" 2>/dev/null | grep -q .; }

# Tạo cấu hình đúng một lần. Các khóa phải giữ nguyên, mất khóa là không đọc lại được dữ liệu.
write_env() {
  local site=$DOMAIN http=80 https=443 url
  if $BEHIND_PROXY; then
    site=:80 http=127.0.0.1:$PORT https=127.0.0.1:$((PORT + 1))
    port_busy "$PORT" && fail "Cổng $PORT đang có chương trình khác dùng. Chọn cổng khác bằng --port"
  else
    for port in 80 443; do
      port_busy $port && fail "Cổng $port đang có chương trình khác dùng. Nếu đó là Nginx hoặc Caddy, chạy lại với --behind-proxy"
    done
    if [ -z "$site" ]; then
      local ip
      ip=$(ip -4 route get 1.1.1.1 | sed -n 's/.* src \([0-9.]*\).*/\1/p')
      [ -n "$ip" ] || fail "Không tìm được địa chỉ IP của máy. Chạy lại với --domain"
      site=${ip//./-}.sslip.io
    fi
  fi
  url=https://${DOMAIN:-$site}
  (
    umask 077
    cat >.env.new <<ENV
POSTGRES_PASSWORD=$(openssl rand -hex 24)
APP_SECRET=$(openssl rand -base64 32)
S3_ACCESS_KEY=GK$(openssl rand -hex 12)
S3_SECRET_KEY=$(openssl rand -hex 32)
GARAGE_RPC_SECRET=$(openssl rand -hex 32)
SITE_ADDRESS=$site
PUBLIC_URL=$url
HTTP_PORT=$http
HTTPS_PORT=$https
MAX_FILE_MB=100
ENV
  )
  mv .env.new .env
}

if [ -f .env ]; then
  say "Giữ nguyên cấu hình trong $DIR/.env"
else
  say "Tạo cấu hình và khóa riêng cho máy này"
  write_env
fi

if $PREBUILT; then
  write_env_line SIMPLE_IMAGE "$IMAGE"
  write_env_line SIMPLE_VERSION "$SIMPLE_REVISION"
  docker compose pull -q api web
else
  if [ -n "$OLD_IMAGE" ]; then
    write_env_line SIMPLE_IMAGE ""
    write_env_line SIMPLE_VERSION ""
  fi
  say "Dựng Simple, lần đầu mất vài phút"
  docker compose build
fi
say "Khởi động"
docker compose up -d --wait --wait-timeout 180 || {
  docker compose ps -a
  fail "Có phần chưa chạy được. Xem lý do bằng: cd $DIR && docker compose logs --tail 50"
}

if $PREBUILT; then prebuilt_clean "$IMAGE" "$SIMPLE_REVISION"; fi

# Nút Cập nhật trong trang Hệ thống. Máy không có systemd thì cập nhật bằng cách chạy lại lệnh này.
enable_update_button() {
  [ "$(id -u)" = 0 ] && [ -d /run/systemd/system ] || return 1
  cat >/etc/systemd/system/simple-update.service <<UNIT
[Unit]
Description=Cap nhat Simple
After=docker.service

[Service]
Type=oneshot
Environment=HOME=/root
ExecStart=/usr/bin/env bash $DIR/docker/update.sh
TimeoutStartSec=3600
UNIT
  cat >/etc/systemd/system/simple-update.path <<UNIT
[Unit]
Description=Cho yeu cau cap nhat Simple

[Path]
PathExists=$DIR/data/control/update.request

[Install]
WantedBy=multi-user.target
UNIT
  systemctl daemon-reload && systemctl enable --now simple-update.path && touch data/host/updater
}
if enable_update_button >/dev/null 2>&1; then
  say "Đã bật nút Cập nhật trong Cài đặt, mục Hệ thống"
else
  rm -f data/host/updater 2>/dev/null || true
fi

URL=$(sed -n 's/^PUBLIC_URL=//p' .env)
if link=$(docker compose exec -T api node dist/cli.js setup-link 2>/dev/null); then
  say "Xong. Mở link này để tạo tài khoản chủ sở hữu, link chỉ dùng được một lần:"
  printf '\n%s\n' "$link"
else
  say "Xong. Simple đang chạy ở $URL"
fi
printf '\nBản sao lưu mỗi đêm nằm ở %s/data/backups. Hãy chép thư mục đó và file %s/.env sang máy khác.
Khi cần dùng lại chúng trên máy mới: %s/docker/restore.sh\n' "$DIR" "$DIR" "$DIR"
