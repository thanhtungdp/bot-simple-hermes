#!/bin/sh
# Cổng chỉ mở cho chính máy này nghĩa là có Nginx hoặc Caddy khác đứng trước, và chỉ nơi đó gọi được
# tới đây. Phải tin địa chỉ nó báo, nếu không mọi người dùng trông như cùng một địa chỉ và cùng bị
# chặn khi một người gõ sai mật khẩu nhiều lần. Các trường hợp khác thì không tin ai.
if [ -z "$TRUSTED_PROXIES" ]; then
  case "$HTTP_PORT" in
    127.0.0.1:*) TRUSTED_PROXIES=private_ranges ;;
    *) TRUSTED_PROXIES=127.0.0.1/32 ;;
  esac
fi
export TRUSTED_PROXIES
exec caddy run --config /etc/caddy/Caddyfile --adapter caddyfile
