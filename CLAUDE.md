# Quy tắc viết mã

`pnpm lint` chặn các lỗi ở mục 1, 2 và 3.

1. **Không file mã nào quá 500 dòng**, nên giữ dưới 300. Chỉ file do máy sinh ra được miễn.
2. **Module backend** nằm ở `apps/server/src/modules/<tên>/`:
   - `index.ts`: cửa vào duy nhất, module khác chỉ được gọi qua đây
   - `operations/`: mỗi thao tác một file
   - `<tên>.repo.ts`: truy vấn dữ liệu
   - `<tên>.test.ts`: kiểm thử
   - Không gọi vòng tròn. `kernel` và `platform` không được gọi lên module.
3. **Mã màu** chỉ nằm trong `packages/brand`.
4. **Mọi chức năng backend là một thao tác** khai báo bằng `defineOperation`. REST, OpenAPI và MCP
   tự sinh từ đó, nên không viết route riêng.
5. **Thao tác ghi dữ liệu** dùng `ctx.tx` và phát sự kiện bằng `ctx.emit`, để dữ liệu, sự kiện và
   nhật ký nằm trong cùng một giao dịch.
6. **MCP**: thao tác quản trị và thao tác duyệt không mở ra. Danh sách ở `MCP_FORBIDDEN_PERMISSIONS`.
7. **Log** không chứa nội dung tin, mật khẩu hay khóa.
8. Đổi API thì chạy `pnpm openapi` và commit `apps/server/openapi.json`.
9. Đổi bảng dữ liệu thì sửa `packages/db/src/schema` rồi chạy `pnpm --filter @simple/db generate`.
   Không sửa file trong `migrations` đã phát hành.
10. **Khung chat, danh sách tin, ô nhập và chuyển động**: đọc `docs/message-ux.md` trước khi sửa. Rút ra bài học mới
    thì ghi thêm vào đó.
