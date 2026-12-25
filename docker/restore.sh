#!/usr/bin/env bash
# Đưa dữ liệu từ máy cũ sang một máy vừa cài Simple.
#
#   sudo ./docker/restore.sh THƯ_MỤC_SAO_LƯU FILE_ENV_CŨ [TÊN_BẢN]
#
# THƯ_MỤC_SAO_LƯU là bản chép của data/backups ở máy cũ, FILE_ENV_CŨ là .env của máy cũ.
# Không ghi TÊN_BẢN thì lấy bản mới nhất. Dữ liệu đang có trên máy này được sao lưu trước.
set -euo pipefail

fail() {
  printf '\nLỗi: %s\n' "$*" >&2
  exit 1
}

[ $# -ge 2 ] || { sed -n '2,/^set /{/^set /d;s/^# \{0,1\}//;p}' "$0" && exit 1; }
SOURCE=$(readlink -f "$1")
OLD_ENV=$(readlink -f "$2")
cd "$(dirname "$(readlink -f "$0")")/.."

[ -f .env ] || fail "Máy này chưa cài Simple. Chạy install.sh trước"
ls "$SOURCE"/*Z/info.json >/dev/null 2>&1 || fail "Không thấy bản sao lưu nào trong $SOURCE"
BACKUP=${3:-$(cd "$SOURCE" && ls -d ./*Z | sort | tail -n 1 | cut -c3-)}
[ -f "$SOURCE/$BACKUP/info.json" ] || fail "Không có bản $BACKUP trong $SOURCE"
SECRET=$(sed -n 's/^APP_SECRET=//p' "$OLD_ENV" | tail -n 1)
[ -n "$SECRET" ] || fail "$OLD_ENV không có APP_SECRET"

mkdir -p data/backups
[ "$SOURCE" = "$(readlink -f data/backups)" ] || cp -R "$SOURCE/." data/backups/

# Kết nối Hermes, email và token bot được mã hóa bằng khóa này. Các khóa khác giữ của máy mới.
if [ "$(sed -n 's/^APP_SECRET=//p' .env)" != "$SECRET" ]; then
  (umask 077 && cp .env .env.before-restore && {
    grep -v '^APP_SECRET=' .env
    printf 'APP_SECRET=%s\n' "$SECRET"
  } >.env.new)
  mv .env.new .env
fi
docker compose up -d --wait --wait-timeout 180
printf 'Đang khôi phục bản %s\n' "$BACKUP"
docker compose exec -T api node dist/cli.js restore "$BACKUP"
printf 'Xong. Mở %s và đăng nhập bằng tài khoản cũ.\n' "$(sed -n 's/^PUBLIC_URL=//p' .env)"
