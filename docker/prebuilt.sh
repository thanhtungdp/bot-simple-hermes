# Dùng bản dựng sẵn thay vì tự dựng trên máy chủ. install.sh và update.sh nạp file này.
#
# Trong .env, SIMPLE_IMAGE cho biết đang dùng bản dựng sẵn, SIMPLE_VERSION là mã commit của image.
# Cấu hình trong thư mục này luôn được đưa về đúng commit đó, nên không lệch với image đang chạy.

read_env() {
  if [ -f .env ]; then sed -n "s/^$1=//p" .env | tail -n 1; fi
}

# write_env_line TÊN GIÁ_TRỊ, giá trị trống thì bỏ hẳn dòng đó.
write_env_line() {
  (umask 077 && { grep -v "^$1=" .env || true; } >.env.new && if [ -n "$2" ]; then printf '%s=%s\n' "$1" "$2" >>.env.new; fi)
  mv .env.new .env
}

# prebuilt_latest TÊN_IMAGE: tải bản mới nhất rồi in ra mã commit của nó.
prebuilt_latest() {
  docker pull -q "$1-server:latest" >&2 || return 1
  docker image inspect -f '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$1-server:latest" |
    grep -E '^[0-9a-f]{40}$'
}

# prebuilt_checkout MÃ_COMMIT: --keep giữ nguyên chỗ người quản trị tự sửa, vướng nhau thì báo lỗi.
# Phải có đủ lịch sử, nếu không thì về sau `git pull` không biết bản nào đi trước bản nào.
prebuilt_checkout() {
  local repo=(git -c "safe.directory=$PWD") full=()
  if [ -f .git/shallow ]; then full=(--unshallow); fi
  "${repo[@]}" fetch -q ${full[@]+"${full[@]}"} origin main && "${repo[@]}" reset -q --keep "$1"
}

# prebuilt_clean TÊN_IMAGE MÃ_COMMIT: bỏ các bản cũ cho đỡ tốn đĩa.
prebuilt_clean() {
  docker image ls --format '{{.Repository}}:{{.Tag}}' | grep -E "^$1-(server|web):" |
    grep -vE ":(latest|$2)\$" | xargs -r docker image rm >/dev/null 2>&1 || true
}
