# Simple Connector

Chạy trên máy có agent và tự gọi ra Simple, để Simple dùng được agent nằm sau modem.

```
Adapter ở máy chủ ─ cổng nội bộ ─ đường dây (WebSocket) ─ Connector ─ trình điều khiển ─ agent
```

- **Đường dây** (`src/line`): ghép nhiều luồng HTTP và WebSocket vào một kết nối. Không biết gì về agent. File lớn được chia mảnh và nhường chỗ cho tin nhắn.
- **Trình điều khiển** (`src/drivers`): biết cách tìm, bật và đăng nhập một loại agent ngay trên máy.
- **Phần dịch giao thức** nằm ở máy chủ (`AgentAdapter`), nên sửa adapter không phải cập nhật các máy.

## Thêm một loại agent

| Agent            | Cách nói chuyện           | Cần làm                                                  |
| ---------------- | ------------------------- | -------------------------------------------------------- |
| Hermes           | HTTP và WebSocket         | Đã có                                                    |
| OpenCode         | HTTP trên máy             | Trình điều khiển bật `opencode serve`, và adapter        |
| Claude, DeepSeek | ACP, JSON-RPC qua `stdio` | Thêm kiểu luồng `stdio`, trình điều khiển và adapter ACP |
| Pi               | RPC, JSON qua `stdio`     | Dùng lại luồng `stdio`, thêm trình điều khiển và adapter |

1. Viết trình điều khiển theo `src/drivers/driver.ts` rồi thêm vào `src/drivers/index.ts`.
2. Thêm tên vào `MachineAgentKind` và `AgentServerKind` trong `packages/contracts`.
3. Viết adapter theo khuôn `packages/agent-core`, thêm vào `ADAPTERS` ở module `agents`.

Máy đã nối tự lấy bản Connector mới sau khi máy chủ Simple cập nhật.
