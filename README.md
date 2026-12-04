# etch

Client-only developer tools: code-to-image, text/JSON diff, and SVG badge generator.
Everything runs in the browser. No backend.

- `src/core/` holds framework-free logic (permalinks, history, badge SVG, diff, export, highlighting, and the YAML, XML, JSONPath, regex, URL, SemVer and cron tools).
- `src/ui/` holds the React shell and tool screens.

```sh
npm install
npm run dev
```

## Use with coding agents

`mcp/server.ts` is an [MCP](https://modelcontextprotocol.io) server that gives coding agents the text tools (Group A) and crypto tools (Group C) as MCP tools. It speaks stdio, makes no network calls and sends no telemetry. Each tool calls the same `src/core/` function as the web UI.

It needs Node 22.18 or newer, which runs the TypeScript sources without a build step.

```sh
npm install
npx etch-mcp        # from the repo root; same as `npm run mcp`
```

To add it to an MCP client, put this in its config (`.mcp.json`, `mcp.json`, `claude_desktop_config.json` and similar), replacing the path with your checkout:

```json
{
  "mcpServers": {
    "etch": {
      "command": "node",
      "args": ["/absolute/path/to/etch/bin/etch-mcp.js"]
    }
  }
}
```

No environment variables or API keys are needed. After `npm link` in the repo, `"command": "etch-mcp"` with no args also works.

Tools:

| Group | Tools |
| --- | --- |
| JSON | `json-format`, `json-validate`, `json-minify` |
| HTML, CSS, SQL | `html-format`, `html-minify`, `css-format`, `css-minify`, `sql-format`, `sql-minify` |
| Encoding | `base64-encode`, `base64-decode`, `url-encode`, `url-decode`, `html-encode`, `html-decode`, `rot13`, `morse-encode`, `morse-decode` |
| Converters | `text-encode`, `text-decode` with `format`: `hex`, `binary`, `octal`, `decimal` (ASCII codes), `unicode` (escapes), `base32` |
| Text | `case-convert` (`target`: camel, pascal, snake, constant, kebab, dot, title, sentence, lower, upper), `unicode-inspect`, `whitespace-visualize`, `lorem-generate` |
| Hashes | `hash-generate` (SHA-1/256/384/512, HMAC with `hmacKey`), `file-checksum` (contents as Base64 or UTF-8 text) |
| IDs | `uuid-generate` (v4, v7), `nanoid-generate`, `random-string-generate` |
| Keys | `secret-key-generate`, `ssh-key-generate`, `rsa-key-generate`, `key-pair-generate` (Ed25519, ECDSA P-256/P-384, RSA) |
| Tokens | `jwt-decode` (decodes only, does not verify the signature), `totp-generate` |

Generated keys and secrets are returned to the agent and not stored anywhere.
