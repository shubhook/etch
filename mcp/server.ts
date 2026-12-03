// etch MCP server over stdio. Exposes the Group A (text) and Group C (crypto)
// tools from src/core/ to coding agents. It makes no network calls and sends
// no telemetry; stdout carries only MCP messages.

import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { createServer } from './create-server.ts'

await createServer().connect(new StdioServerTransport())
