// Webpage shot: paste a public URL, pick a block of the page, and frame it.
// The server (server/webshot) loads the page in headless Chromium, returns a
// picture of it with the boxes of its blocks, and captures the one you click
// along its own edges. The frame and export are the Screenshot tool's.

import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { copyTextToClipboard } from '../../core/export.ts'
import type { ShotState, WebShotState } from '../../core/types.ts'
import { BlockSkeleton, PageSkeleton } from '../components/PageSkeleton.tsx'
import { Button, fieldClass, Readout, Row, Segmented, Slider, TextInput, Toggle } from '../components/controls.tsx'
import type { PanelSection } from '../components/SettingsPanel.tsx'
import { ENTER, EXIT } from '../motion.ts'
import { OVERLAY_CLEARANCE } from '../shell.ts'
import { areaBlock, findBlock, MIN_AREA } from './pageArea.ts'
import { ShotEditor } from './Screenshot.tsx'
import type { ToolProps } from './types.ts'

const TOKEN_KEY = 'etch-api-token'
const VIEWPORTS = [
  { value: '1024', label: '1024' },
  { value: '1280', label: '1280' },
  { value: '1440', label: '1440' },
  { value: '390', label: 'Phone' },
]

export interface PageBlock {
  n: number
  x: number
  y: number
  width: number
  height: number
  select: string
  label: string
}

export interface LoadedPage {
  url: string
  title: string
  image: string
  page: { width: number; height: number }
  blocks: PageBlock[]
  auto: { select: string; label: string } | null
}

type Mode = 'pick' | 'preview'

export function WebShot({ state, onChange }: ToolProps<'webshot'>) {
  const set = <K extends keyof WebShotState>(key: K, value: WebShotState[K]) => onChange({ ...state, [key]: value })
  const [token, setToken] = useToken()
  const [loaded, setLoaded] = useState<LoadedPage | null>(null)
  const [image, setImage] = useState<Blob | null>(null)
  const [busy, setBusy] = useState<'page' | 'shot' | null>(null)
  /** The block being captured, shimmering in the picker until it arrives. */
  const [pending, setPending] = useState('')
  const [error, setError] = useState('')
  const [mode, setMode] = useState<Mode>('pick')

  const request = useCallback(
    async (path: string, body: object) => {
      const res = await fetch(path, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
        body: JSON.stringify(body),
      })
      if (res.ok) return res
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      // 401 and 429 bodies explain what to do (add a token, or wait).
      if (res.status === 401 && !data.error) throw new Error('This server needs an access token. Add it in the Export tab.')
      throw new Error(data.error ?? `The server answered ${res.status}`)
    },
    [token],
  )

  const pageOptions = {
    url: state.page.trim() && withScheme(state.page.trim()),
    width: state.viewport,
    theme: state.theme,
    hideSticky: state.hideSticky,
    hideBanners: state.hideBanners,
  }

  async function load() {
    if (!pageOptions.url) return
    setBusy('page')
    setError('')
    setMode('pick')
    try {
      const res = await request('/api/blocks', { ...pageOptions, image: true })
      setLoaded((await res.json()) as LoadedPage)
    } catch (err) {
      setError(message(err))
    } finally {
      setBusy(null)
    }
  }

  async function captureBlock(select: string) {
    if (!pageOptions.url) return
    setBusy('shot')
    setPending(select)
    setError('')
    try {
      const res = await request('/api/shot', { ...pageOptions, select, margin: state.margin, style: 'none', scale: Math.min(state.scale, 3) })
      setImage(await res.blob())
      const page = new URL(loaded?.url ?? pageOptions.url)
      onChange({ ...state, select, url: state.url || `${page.host}${page.pathname === '/' ? '' : page.pathname}` })
      setMode('preview')
    } catch (err) {
      setError(message(err))
    } finally {
      setBusy(null)
      setPending('')
    }
  }

  // A link with a page in it loads that page and captures its block again.
  const opened = useRef(false)
  useEffect(() => {
    if (opened.current || !state.page.trim()) return
    opened.current = true
    void load()
    if (state.select !== 'auto') void captureBlock(state.select)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const selected = findBlock(loaded, state.select)

  const capture: PanelSection[] = [
    {
      id: 'page',
      title: 'Page',
      tab: 'Capture',
      controls: 2,
      content: (
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            void load()
          }}
        >
          <div className="flex gap-2">
            <TextInput id="webshot-url" value={state.page} onChange={(v) => set('page', v)} placeholder="stripe.com/pricing" mono />
            <Button type="submit" variant="primary" disabled={!state.page.trim() || busy !== null}>
              Load
            </Button>
          </div>
          <p className="m-0 text-[12px] text-mute">Any public page. Click a block or drag an area. A link with an #anchor picks that element.</p>
        </form>
      ),
    },
    {
      id: 'browser',
      title: 'Browser',
      tab: 'Capture',
      controls: 4,
      content: (
        <>
          <Segmented label="Browser width" value={String(state.viewport)} options={VIEWPORTS} onChange={(v) => set('viewport', Number(v))} />
          <Row label="Page">
            <Segmented
              label="Page color scheme"
              value={state.theme}
              options={[
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' },
              ]}
              onChange={(v) => set('theme', v)}
            />
          </Row>
          <Toggle label="Hide sticky headers" checked={state.hideSticky} onChange={(v) => set('hideSticky', v)} />
          <Toggle label="Hide cookie banners" checked={state.hideBanners} onChange={(v) => set('hideBanners', v)} />
          {loaded && (
            <Button onClick={() => void load()} disabled={busy !== null}>
              Reload page
            </Button>
          )}
        </>
      ),
    },
    {
      id: 'selection',
      title: 'Selection',
      tab: 'Capture',
      controls: 2,
      content: (
        <>
          <Readout label="Rule" value={<span className="font-mono">{state.select === 'auto' && selected ? `auto → ${selected.select}` : state.select}</span>} />
          <Slider id="webshot-margin" label="Space around block" value={state.margin} min={0} max={64} step={2} unit="px" onChange={(v) => set('margin', v)} />
          <Button onClick={() => void captureBlock(state.select)} disabled={!state.page.trim() || busy !== null}>
            {image ? 'Capture again' : 'Capture'}
          </Button>
          {loaded && loaded.blocks.length > 0 && (
            <ul className="m-0 flex list-none flex-col p-0">
              {loaded.blocks.slice(0, 40).map((b) => (
                <li key={b.n}>
                  <button
                    type="button"
                    onClick={() => void captureBlock(b.select)}
                    disabled={busy !== null}
                    className={clsx(
                      'flex h-control w-full items-center gap-2 rounded-control px-2 text-left text-[13px] hover:bg-sunken',
                      b === selected && 'bg-sunken font-medium',
                    )}
                  >
                    <span className="min-w-0 flex-1 truncate">{b.label}</span>
                    <span className="shrink-0 font-mono text-[12px] text-mute tabular-nums">
                      {b.width} × {b.height}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      ),
    },
  ]

  const call = {
    url: pageOptions.url,
    select: state.select,
    width: state.viewport,
    theme: state.theme,
    margin: state.margin,
    style: 'x-post',
    scale: Math.min(state.scale, 3),
  }
  const curl = `curl -X POST "$ETCH_URL/api/shot" \\\n  -H "Authorization: Bearer $ETCH_TOKEN" \\\n  -H "content-type: application/json" \\\n  -d '${JSON.stringify(call)}' \\\n  -o shot.png`
  const copy = (text: string, done: string) =>
    copyTextToClipboard(text).then(
      () => toast.success(done),
      (err: unknown) => toast.error(message(err)),
    )

  const api: PanelSection[] = [
    {
      id: 'token',
      title: 'Access token',
      tab: 'Export',
      controls: 1,
      content: (
        <>
          <input
            type="password"
            aria-label="Access token"
            value={token}
            placeholder="ETCH_TOKEN"
            autoComplete="off"
            onChange={(e) => setToken(e.target.value)}
            className={clsx(fieldClass, 'font-mono')}
          />
          <p className="m-0 text-[12px] text-mute">
            Optional. Without it, captures are free within a limit (20 an hour). With the server's ETCH_TOKEN there is no limit. Kept in this
            browser only, never in links or history.
          </p>
        </>
      ),
    },
    {
      id: 'curl',
      title: 'Same shot from a script',
      tab: 'Export',
      controls: 2,
      content: (
        <>
          <pre className="m-0 overflow-x-auto rounded-control bg-sunken p-3 font-mono text-[12px] leading-5 whitespace-pre">{curl}</pre>
          <div className="flex gap-2">
            <Button onClick={() => void copy(curl, 'cURL copied')}>Copy cURL</Button>
            <Button onClick={() => void copy(JSON.stringify(call, null, 2), 'JSON copied')}>Copy JSON</Button>
          </div>
          <p className="m-0 text-[12px] text-mute">
            Agents can use the MCP server at <span className="font-mono">/api/mcp</span>: capture_webpage and list_webpage_blocks.
          </p>
        </>
      ),
    },
  ]

  const picker = (
    <div className="relative min-h-full px-6 pb-6" style={{ paddingTop: OVERLAY_CLEARANCE + 44 }}>
      {busy === 'page' ? (
        <PageSkeleton />
      ) : loaded ? (
        <PagePicker page={loaded} selected={selected} pending={pending} busy={busy !== null} onPick={(b) => void captureBlock(b.select)} />
      ) : (
        <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-center">
          <p className="m-0 text-[14px] font-medium">Paste a public page to start</p>
          <p className="m-0 max-w-[360px] text-[13px] text-mute">Enter a URL in the Page section, then click the block you want, or drag to draw any area. A block is captured along its own edges.</p>
          {error && <p className="m-0 max-w-[420px] text-[13px] text-warn">{error}</p>}
        </div>
      )}
      <AnimatePresence>
        {loaded && error && !busy && (
          <motion.div
            className="fixed bottom-6 left-1/2 z-10 -translate-x-1/2 rounded-pill bg-panel px-4 py-2 text-[13px] text-warn shadow-frame ring-1 ring-line"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0, transition: ENTER }}
            exit={{ opacity: 0, y: 8, transition: EXIT }}
          >
            {error}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )

  return (
    <ShotEditor
      toolId="webshot"
      state={state as ShotState}
      onChange={(s) => onChange({ ...state, ...s })}
      asset={image}
      onAssetChange={setImage}
      source={{
        sections: capture,
        after: api,
        startTab: 'Capture',
        canvas: mode === 'pick' ? picker : undefined,
        canvasTop: (
          <div className="w-56 rounded-control bg-panel shadow-panel">
            <Segmented
              label="View"
              value={mode}
              options={[
                { value: 'pick', label: 'Pick area' },
                { value: 'preview', label: 'Preview' },
              ]}
              onChange={setMode}
            />
          </div>
        ),
        empty: (
          <div className="flex size-full items-center justify-center p-6 text-center text-[13px] text-mute">
            {busy === 'shot' ? <BlockSkeleton /> : 'Pick a block of the page to frame it here.'}
          </div>
        ),
      }}
    />
  )
}

/**
 * The loaded page at the canvas's width, with its blocks over it. Hovering
 * outlines the smallest block under the pointer; clicking captures it.
 */
export function PagePicker({
  page,
  selected,
  pending = '',
  busy,
  onPick,
}: {
  page: LoadedPage
  selected: PageBlock | undefined
  /** Select rule of a block being captured: it shimmers until the capture arrives. */
  pending?: string
  busy: boolean
  onPick: (block: PageBlock) => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const [hover, setHover] = useState<PageBlock | null>(null)
  const [scale, setScale] = useState(1)

  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setScale(el.clientWidth / page.page.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [page.page.width])

  /** Where the pointer is, in page px. */
  function pointAt(e: { clientX: number; clientY: number }) {
    const r = box.current!.getBoundingClientRect()
    return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale }
  }

  function blockAt(e: { clientX: number; clientY: number }) {
    const { x, y } = pointAt(e)
    let best: PageBlock | null = null
    for (const b of page.blocks) {
      if (x < b.x || y < b.y || x > b.x + b.width || y > b.y + b.height) continue
      if (!best || b.width * b.height < best.width * best.height) best = b
    }
    return best
  }

  const place = (b: { x: number; y: number; width: number; height: number }) => ({ left: b.x * scale, top: b.y * scale, width: b.width * scale, height: b.height * scale })

  // Dragging draws any area of the page (a box: rule), for pages whose
  // blocks don't split where you want them. A click still picks a block.
  const start = useRef<{ x: number; y: number } | null>(null)
  const [drag, setDrag] = useState<PageBlock | null>(null)
  const dragArea = (e: { clientX: number; clientY: number }): PageBlock | null => {
    const a = start.current
    if (!a) return null
    const b = pointAt(e)
    const x = Math.round(Math.max(0, Math.min(a.x, b.x)))
    const y = Math.round(Math.max(0, Math.min(a.y, b.y)))
    const width = Math.round(Math.min(page.page.width, Math.max(a.x, b.x)) - x)
    const height = Math.round(Math.max(a.y, b.y) - y)
    // Under 6 screen px it was a click, not a drag.
    if (width * scale < 6 && height * scale < 6) return null
    return areaBlock(`box:${x},${y},${width},${height}`) ?? null
  }

  return (
    <div
      ref={box}
      className={clsx('relative mx-auto overflow-hidden rounded-frame shadow-frame', busy ? 'cursor-progress' : 'cursor-pointer')}
      style={{ maxWidth: page.page.width }}
      onPointerDown={(e) => {
        if (busy || e.button !== 0) return
        // Touch scrolls the page; areas are drawn with a mouse or pen.
        if (e.pointerType === 'touch') return
        e.preventDefault()
        e.currentTarget.setPointerCapture(e.pointerId)
        start.current = pointAt(e)
      }}
      onPointerMove={(e) => {
        const area = dragArea(e)
        setDrag(area)
        setHover(area ? null : blockAt(e))
      }}
      onPointerLeave={() => setHover(null)}
      onPointerCancel={() => {
        start.current = null
        setDrag(null)
      }}
      onPointerUp={(e) => {
        const area = dragArea(e)
        start.current = null
        setDrag(null)
        if (busy) return
        if (area) {
          if (area.width >= MIN_AREA && area.height >= MIN_AREA) onPick(area)
          return
        }
        const b = blockAt(e)
        if (b) onPick(b)
      }}
    >
      <img src={page.image} alt={`${page.title}, as loaded`} draggable={false} className="block w-full select-none" />
      {selected && (
        <div className="pointer-events-none absolute rounded-[4px] outline-2 outline-accent" style={place(selected)}>
          <span className="absolute -top-6 left-0 rounded-[4px] bg-accent px-1.5 font-mono text-[11px] leading-5 whitespace-nowrap text-on-primary">
            {selected.select} · {selected.width} × {selected.height}
          </span>
        </div>
      )}
      {page.blocks
        .filter((b) => b.select === pending)
        .slice(0, 1)
        .map((b) => (
          <div key={b.n} className="skeleton pointer-events-none absolute rounded-[4px] opacity-60" style={place(b)} />
        ))}
      {drag && (
        <div className="pointer-events-none absolute rounded-[4px] bg-accent/8 outline-2 outline-accent" style={place(drag)}>
          <span className="absolute -top-6 left-0 rounded-[4px] bg-accent px-1.5 font-mono text-[11px] leading-5 whitespace-nowrap text-on-primary">
            {drag.width} × {drag.height}
          </span>
        </div>
      )}
      {hover && hover !== selected && (
        <div className="pointer-events-none absolute rounded-[4px] bg-accent/8 outline-2 outline-accent/50 outline-dashed" style={place(hover)}>
          <span className="absolute -top-6 left-0 rounded-[4px] bg-panel px-1.5 text-[11px] leading-5 whitespace-nowrap shadow-panel ring-1 ring-line">{hover.label}</span>
        </div>
      )}
    </div>
  )
}

/** The API token, kept in this browser only (never in the state, links or history). */
export function useToken(): [string, (t: string) => void] {
  const [token, setState] = useState(() => {
    try {
      return localStorage.getItem(TOKEN_KEY) ?? ''
    } catch {
      return ''
    }
  })
  const set = (t: string) => {
    setState(t)
    try {
      if (t) localStorage.setItem(TOKEN_KEY, t)
      else localStorage.removeItem(TOKEN_KEY)
    } catch {
      // Blocked storage: the token works for this session.
    }
  }
  return [token, set]
}

const withScheme = (u: string) => (/^https?:\/\//i.test(u) ? u : `https://${u}`)
const message = (err: unknown) => (err instanceof Error ? err.message : String(err))
