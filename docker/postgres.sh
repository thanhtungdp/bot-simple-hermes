#!/bin/sh
# Chạy PostgreSQL với bộ nhớ chia theo RAM của máy. Mặc định của PostgreSQL chỉ dùng 128 MB, nên bảng cả
# triệu dòng phải đọc lại từ đĩa liên tục. Các dịch vụ khác cũng nằm trên máy này, vì vậy chỉ lấy một phần.
set -eu

total=$(awk '/^MemTotal:/ { print int($2 / 1024) }' /proc/meminfo)
# Container bị giới hạn bộ nhớ thì tính theo giới hạn đó.
limit=$(cat /sys/fs/cgroup/memory.max 2>/dev/null || echo max)
if [ "$limit" != max ] && [ $((limit / 1048576)) -lt "$total" ]; then total=$((limit / 1048576)); fi

# between THẤP GIÁ_TRỊ CAO
between() {
  if [ "$2" -lt "$1" ]; then echo "$1"; elif [ "$2" -gt "$3" ]; then echo "$3"; else echo "$2"; fi
}

# Cố ý giữ `work_mem` mặc định. Tăng lên 32 MB làm PostgreSQL bỏ cách tính song song, và phép gom qua bảng
# khác ở bảng triệu dòng chậm đi hơn hai lần.
#
# pg_prewarm ghi lại những gì đang nằm trong bộ nhớ và nạp lại sau khi khởi động, để lần mở bảng đầu tiên
# sau khi cập nhật không phải chờ đọc đĩa.
exec docker-entrypoint.sh postgres \
  -c shared_buffers="$(between 128 $((total / 5)) 8192)MB" \
  -c effective_cache_size="$(between 256 $((total / 2)) 65536)MB" \
  -c maintenance_work_mem="$(between 64 $((total / 16)) 512)MB" \
  -c random_page_cost=1.1 \
  -c shared_preload_libraries=pg_prewarm
