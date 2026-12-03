// Builds the MCP server with every tool from tools.ts registered. Kept apart
// from server.ts so tests can connect to it without starting stdio.

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { TOOLS } from './tools.ts'

export function createServer(): McpServer {
  const server = new McpServer({ name: 'etch', version: '0.1.0' })
  for (const t of TOOLS) {
    server.registerTool(t.name, { description: t.description, inputSchema: t.inputSchema }, (args) => t.handler(args as never))
  }
  return server
}
