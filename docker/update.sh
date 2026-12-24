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
  local repo before
  repo=(git -c "safe.directory=$PWD")

  report() {
    printf '{"state":"%s","step":"%s","at":"%s"}\n' "$1" "$2" "$(date -u +%Y-%m-%dT%H:%M:%S.000Z)" \
      >data/host/update.json.new
    chmod 644 data/host/update.json.new
    mv data/host/update.json.new data/host/update.json
    printf '%s: %s\n' "$2" "$1"
  }
  start() { docker compose build && report running restart && docker compose up -d --wait --wait-timeout 180; }

  before=$("${repo[@]}" rev-parse HEAD) || return 1
  report running backup
  docker compose exec -T worker node dist/cli.js backup || { report failed backup && return 1; }
  report running download
  "${repo[@]}" pull --ff-only || { report failed download && return 1; }
  report running build
  if start; then
    report done restart
    docker image prune -f >/dev/null
    return 0
  fi
  # Bản mới không chạy được: quay về đúng bản cũ.
  report running rollback
  "${repo[@]}" reset --keep "$before" && docker compose build && docker compose up -d --wait --wait-timeout 180
  report failed rollback
  return 1
}

main
exit
