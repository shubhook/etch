import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { Readable } from 'node:stream'
import { defineConfig, type Plugin } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss(), captureApi()],
})

/**
 * Serves the Vercel functions in api/ from the dev server, so the capture API
 * and its MCP endpoint work with `npm run dev`. Production uses Vercel's own
 * routing; this plugin only runs in dev.
 */
function captureApi(): Plugin {
  const routes: Record<string, string> = {
    '/api/shot': 'handleShot',
    '/api/blocks': 'handleBlocks',
    '/api/mcp': 'handleMcp',
    '/api/video': 'handleVideo',
  }
  return {
    name: 'etch-capture-api',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const path = req.url?.split('?')[0] ?? ''
        const name = routes[path]
        if (!name) return next()
        try {
          const mod = await server.ssrLoadModule('/server/webshot/http.ts')
          const handler = mod[name] as (r: Request) => Promise<Response>
          const hasBody = req.method !== 'GET' && req.method !== 'HEAD'
          const request = new Request(new URL(req.url!, `http://${req.headers.host}`), {
            method: req.method,
            headers: req.headers as Record<string, string>,
            body: hasBody ? (Readable.toWeb(req) as ReadableStream) : undefined,
            ...(hasBody ? { duplex: 'half' } : {}),
          })
          const response = await handler(request)
          res.statusCode = response.status
          response.headers.forEach((v, k) => res.setHeader(k, v))
          // Streamed, so /api/video sends frames as they are taken.
          if (!response.body) return void res.end()
          Readable.fromWeb(response.body as import('node:stream/web').ReadableStream).pipe(res)
        } catch (err) {
          next(err)
        }
      })
    },
  }
}
