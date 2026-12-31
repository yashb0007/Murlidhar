# 12. MCP (Model Context Protocol) Connections for Development

Configure these MCP servers in your IDE (Cursor / Claude Code / VS Code) to accelerate building and debugging Murlidhar's stack:

## 12.1 Recommended MCP Servers
1. **Supabase MCP (`@supabase/mcp-server-supabase`):**
   - Inspect live table schemas, check role grants, run `EXPLAIN ANALYZE` on `idx_orders_pending`, and verify `approve_counter_order` RPC behavior.
2. **GitHub MCP:**
   - Manage PRs, track issues across Weeks 1–4, and review migration diffs.
3. **Playwright MCP:**
   - Run automated mobile-viewport E2E tests for backend order expiry, cashier approval race conditions, and ₹100 threshold edge cases.

## 12.2 Sample `.mcp.json`
```json
{
  "mcpServers": {
    "supabase": {
      "command": "npx",
      "args": ["-y", "@supabase/mcp-server-supabase@latest", "--project-ref", "<your-project-ref>"],
      "env": {
        "SUPABASE_ACCESS_TOKEN": "<your-pat>"
      }
    },
    "playwright": {
      "command": "npx",
      "args": ["-y", "@playwright/mcp@latest"]
    }
  }
}
```
