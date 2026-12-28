#!/usr/bin/env bash
# Cập nhật Simple theo yêu cầu từ trang Hệ thống. systemd chạy file này khi có file
# data/control/update.request. Nội dung file đó không bao giờ được đọc, nên từ trong container chỉ
# bấm được đúng một nút là "cập nhật lên bản mới nhất".
#
# Cả kịch bản nằm trong một hàm, vì `git pull` thay chính file này trong lúc đang chạy.
set -uo pipefail

main() {
  cd "$(dirname "$(readlink -f "$0")")/.." || exit 1
  rm -f data/control/update.request
  . docker/prebuilt.sh
  local repo before image old_version revision
  repo=(git -c "safe.directory=$PWD")
  image=$(read_env SIMPLE_IMAGE)
  old_version=$(read_env SIMPLE_VERSION)

  report() {
    printf '{"state":"%s","step":"%s","at":"%s"}\n' "$1" "$2" "$(date -u +%Y-%m-%dT%H:%M:%S.000Z)" \
      >data/host/update.json.new
    chmod 644 data/host/update.json.new
    mv data/host/update.json.new data/host/update.json
    printf '%s: %s\n' "$2" "$1"
  }
  up() { docker compose up -d --wait --wait-timeout 180; }
  # Bản dựng sẵn thì tải image và cấu hình đi kèm, còn lại thì lấy mã mới.
  download() {
    if [ -z "$image" ]; then
      "${repo[@]}" pull --ff-only
      return
    fi
    revision=$(prebuilt_latest "$image") && prebuilt_checkout "$revision" &&
      write_env_line SIMPLE_VERSION "$revision" && docker compose pull -q api web
  }
  build() { [ -n "$image" ] || { report running build && docker compose build; }; }
  back() {
    "${repo[@]}" reset --keep "$before"
    if [ -n "$image" ]; then write_env_line SIMPLE_VERSION "$old_version"; fi
  }

  before=$("${repo[@]}" rev-parse HEAD) || return 1
  report running backup
  docker compose exec -T worker node dist/cli.js backup || { report failed backup && return 1; }
  report running download
  download || { back; report failed download; return 1; }
  if build && report running restart && up; then
    report done restart
    if [ -n "$image" ]; then prebuilt_clean "$image" "$revision"; fi
    docker image prune -f >/dev/null
    return 0
  fi
  # Bản mới không chạy được: quay về đúng bản cũ.
  report running rollback
  back && { [ -n "$image" ] || docker compose build; } && up
  report failed rollback
  return 1
}

main
exit
