# etch

25 developer and design tools on one dark screen. Related tools share a page as tabs, for example JSON, YAML, CSV, TypeScript and Schema.

| Group | Tools |
| --- | --- |
| Create | Video studio, Webpage shot, Screenshot, Code image, Image tools, QR code, Badge, Icons |
| Text and data | Diff, Markdown, JSON, Formatter, Encode / decode, Regex |
| Web and security | HTTP, URL parser, JWT, Hash, ID generator, Timestamp, Cron |
| Color and CSS | Color, Gradient, Shadow, SVG |

Every tool runs in the browser. The one exception is the webpage capture API in `api/`, which runs headless Chromium on the server.

- `src/core/` holds framework-free logic (permalinks, history, export, highlighting and the logic of each tool).
- `src/ui/` holds the React shell and tool screens. `src/ui/tools/registry.ts` lists every tool with its name, group, icon and search words.
- `src/ui/home/engraving.glsl.ts` draws the engraved object for each tool. A new tool needs a shape there.

```sh
npm install
npm run dev
```

## Deploy

The site is a static Vite build, deployed on Vercel. `vercel.json` pins the settings: `npm ci`, then `npm run build`, serving `dist/`. Tool state lives in the URL hash, so the host needs no rewrites. The files in `api/` deploy as Vercel functions (2 GB memory, 60 s limit; 300 s for `api/video.ts`, which Hobby allows) for the capture API below; set `ETCH_TOKEN` in the project's environment variables, or those routes answer 503.

To deploy, import the repo in Vercel, or from the CLI:

```sh
npx vercel          # preview deployment
npx vercel --prod   # production
```

Files under `/assets/` have hashed names, so Vercel serves them with a one-year immutable cache. `index.html` is always revalidated, so a new deploy shows up on the next page load.

## Use with coding agents

`mcp/server.ts` is an [MCP](https://modelcontextprotocol.io) server that gives coding agents text and crypto tools as MCP tools. It speaks stdio, makes no network calls and sends no telemetry. Each tool calls the same `src/core/` function as the web UI.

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

## Webpage capture API

`api/shot.ts`, `api/blocks.ts` and `api/mcp.ts` load a public page in headless Chromium, pick one block of it, crop along that block's own border and draw it in the Screenshot tool's frame. The Webpage shot tool is the same thing with a picker: it shows the loaded page, you click a block (or drag to draw any area), and it opens in the Screenshot frame. Its Export tab has the matching cURL call. `/api/blocks` also takes `"image": true` for the picker, which returns a JPEG of the page; the MCP tool leaves it out. Blocks are boxes that draw themselves (border, shadow or background), semantic boxes (sections, articles, figures, code, tables, media, list items, forms) and containers that open with a heading. A block is picked by rule, with no AI:

| `select` | Picks |
| --- | --- |
| `auto` (default) | The URL's `#anchor` (e.g. `#issuecomment-123`, `#L10`), else the GitHub issue body, else the page's `article`, else the biggest block on the first screen, else the first screen |
| `box:x,y,width,height` | That area of the page, in CSS px; works on any page |
| `#id` | That element |
| `github:issue-body`, `github:title`, `github:comment:N` | GitHub presets; comment 1 is the issue body |
| `text:some words` | The block around the first match |
| `block:N` | The Nth block from `/api/blocks` |
| `page`, `viewport` | The whole page (cut at 8000 px) or the first screen |
| anything else, or `css:...` | A CSS selector, taken as is |

Every match except a CSS selector widens to the nearest box that draws its own border or shadow, so a comment comes out whole rather than as its header. If nothing matches, the response is a 422 listing the blocks on the page.

Requests with `Authorization: Bearer $ETCH_TOKEN` have no limits. Without it, `/api/shot` and `/api/blocks` still answer the etch site itself, so visitors can use the Webpage shot tool, within free limits: `ETCH_ANON_PER_HOUR` per visitor (default 20) and `ETCH_ANON_PER_DAY` in total (default 500). Set either to 0 to turn free captures off. Scripts, agents and MCP always need the token. Pages must be public: localhost and private addresses are refused, redirects included.

The free limits count in Upstash Redis, because each function call may run on a fresh instance. Add Upstash Redis to the Vercel project from the Marketplace, which sets `KV_REST_API_URL` and `KV_REST_API_TOKEN`. Without it, each function instance counts in its own memory, so free captures work but the limits are looser. Visitors are counted by a hash of their IP address; the address itself is never stored. A spend limit in Vercel's billing settings caps the worst case.

```sh
curl -H "Authorization: Bearer $ETCH_TOKEN" -o shot.png \
  "$ETCH_URL/api/shot?url=https://github.com/owner/repo/issues/1%23issuecomment-123&style=x-post"

curl -H "Authorization: Bearer $ETCH_TOKEN" -H 'content-type: application/json' -o shot.png "$ETCH_URL/api/shot" \
  -d '{"url":"https://github.com/owner/repo/issues/1","select":"github:comment:2","theme":"dark","style":{"preset":"window","background":"gradient:lagoon"}}'
```

Options (query string or JSON body): `url`, `select`, `width` (viewport, default 1280), `theme` (`light`/`dark`), `margin` (page kept around the block, default 12), `hideSticky`, `hideBanners` (both default true), `style` and `scale` (1 to 3, default 2). `style` is a preset (`x-post` 16:9 with a browser bar, `window`, `clean`, `dark`, or `none` for the plain crop) or an object of the Screenshot tool's frame fields: `preset`, `aspect`, `background`, `padding`, `chrome`, `url`, `cardRadius`, `tilt`, `border`, `shadowBlur`, `shadowOpacity`, `shadowOffset`. The response is the PNG. The `x-etch-select` header holds a rule that picks the same block again.

### Video studio

`api/video.ts` records one block of a public page while a cursor moves onto it and rests there, so the clip shows the block's hover animation. The Video studio tool sends it the same page options plus `select`, `isolate` (hide the rest of the page, default true), `aspect` (`4:3`, `1:1`, `4:5`, `16:9`, `9:16`; at most 1080p), `fill` (share of the frame the block takes, 0.3 to 0.9), `hover` (seconds the cursor rests, 1 to 4) and `fps` (30 or 60).

The page's clock is frozen once it loads and moves forward one frame at a time, so every frame is evenly spaced however long a screenshot takes. Frames where nothing moved are not captured again. The response streams the frames as WebP, each record a type byte and a 4-byte length (see `src/core/video.ts`); the browser draws the cursor and encodes the MP4 with WebCodecs, so the server never runs a video encoder. A 6 s clip at 60 fps takes about 10 s. Free videos have their own limits: `ETCH_ANON_VIDEOS_PER_HOUR` per visitor (default 5) and `ETCH_ANON_VIDEOS_PER_DAY` in total (default 50).

For AI agents, `/api/mcp` is an MCP server over streamable HTTP with two tools: `capture_webpage` (same options, returns the PNG as image content) and `list_webpage_blocks`. Add it to a client as a remote server:

```json
{
  "mcpServers": {
    "etch-webshot": {
      "type": "http",
      "url": "https://<your-etch-domain>/api/mcp",
      "headers": { "Authorization": "Bearer <ETCH_TOKEN>" }
    }
  }
}
```

Locally, `npm run dev` serves the same routes. Without `ETCH_TOKEN` set they need no token there. The dev server uses `CHROME_PATH`, an installed Chrome or Chromium, or Playwright's headless shell.
