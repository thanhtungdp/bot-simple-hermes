export const MCP_CLIENTS = ['claude', 'json', 'hermes', 'curl'] as const
export type McpClient = (typeof MCP_CLIENTS)[number]

/** Đoạn cấu hình chép dán được ngay cho từng ứng dụng. */
export function mcpSample(client: McpClient, origin: string, key: string): string {
  const url = `${origin}/mcp`
  switch (client) {
    case 'claude':
      return `claude mcp add --transport http simple ${url} --header "Authorization: Bearer ${key}"`
    case 'json':
      return JSON.stringify(
        { mcpServers: { simple: { url, headers: { Authorization: `Bearer ${key}` } } } },
        null,
        2,
      )
    case 'hermes':
      return `mcp_servers:\n  simple:\n    url: ${url}\n    headers:\n      Authorization: "Bearer ${key}"`
    case 'curl':
      return `curl ${origin}/v1/me -H "Authorization: Bearer ${key}"`
  }
}
