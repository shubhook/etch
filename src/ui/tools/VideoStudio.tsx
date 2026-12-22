// Video studio: paste a public URL, pick a block, and get a short MP4 of a
// cursor moving onto it, so its hover animation plays. The server
// (server/webshot/video.ts) records the frames on a frozen clock; this page
// draws the cursor and encodes the MP4 (videoRecorder.ts), showing the video
// as it is put together.

import clsx from 'clsx'
import { useCallback, useEffect, useRef, useState } from 'react'
import { downloadBlob } from '../../core/export.ts'
import { exportBaseName, type VideoState } from '../../core/types.ts'
import { duration, FILL_RANGE, HOVER_RANGE, VIDEO_SIZES, type VideoAspect, type VideoHeader } from '../../core/video.ts'
import { Button, fieldClass, Readout, Row, Segmented, Slider, TextInput, Toggle } from '../components/controls.tsx'
import type { ExportAction } from '../components/ExportMenu.tsx'
import { PageSkeleton } from '../components/PageSkeleton.tsx'
import type { PanelSection } from '../components/SettingsPanel.tsx'
import { ToolLayout } from '../components/ToolLayout.tsx'
import type { ToolProps } from './types.ts'
import { canEncodeVideo, recordVideo } from './videoRecorder.ts'
import { findBlock } from './pageArea.ts'
import { isStale, Notice, PagePicker, PageStart, useToken, type LoadedPage } from './WebShot.tsx'

const VIEWPORTS = [
  { value: '1024', label: '1024' },
  { value: '1280', label: '1280' },
  { value: '1440', label: '1440' },
  { value: '390', label: 'Phone' },
]
const ASPECT_LABELS: Record<VideoAspect, string> = { '4:3': '4:3', '1:1': '1:1', '4:5': '4:5', '16:9': '16:9', '9:16': '9:16' }

type Mode = 'pick' | 'video'
type Recording =
  | { phase: 'idle' }
  | { phase: 'starting' }
  | { phase: 'recording'; canvas: HTMLCanvasElement; header: VideoHeader; frame: number }
  | { phase: 'done'; blob: Blob; url: string; header: VideoHeader }

export function VideoStudio({ state, onChange }: ToolProps<'video'>) {
  const set = <K extends keyof VideoState>(key: K, value: VideoState[K]) => onChange({ ...state, [key]: value })
  const [token, setToken] = useToken()
  const [loaded, setLoaded] = useState<LoadedPage | null>(null)
  const [loading, setLoading] = useState(false)
  const [rec, setRec] = useState<Recording>({ phase: 'idle' })
  const [error, setError] = useState('')
  const [mode, setMode] = useState<Mode>('pick')
  const abort = useRef<AbortController | null>(null)
  // Leaving the tool stops its page load; `abort` stops a recording.
  const leaving = useRef(new AbortController())
  const busy = loading || rec.phase === 'starting' || rec.phase === 'recording'

  const request = useCallback(
    async (path: string, body: object, signal?: AbortSignal) => {
      const res = await fetch(path, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
        body: JSON.stringify(body),
        signal,
      })
      if (res.ok) return res
      const data = (await res.json().catch(() => ({}))) as { error?: string }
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
    const { signal } = leaving.current
    setLoading(true)
    setError('')
    setMode('pick')
    try {
      const res = await request('/api/blocks', { ...pageOptions, image: true }, signal)
      const page = (await res.json()) as LoadedPage
      if (!signal.aborted) setLoaded({ ...page, options: pageOptions })
    } catch (err) {
      if (!signal.aborted) setError(message(err))
    } finally {
      if (!signal.aborted) setLoading(false)
    }
  }

  async function record() {
    if (!pageOptions.url) return
    abort.current?.abort()
    const controller = new AbortController()
    abort.current = controller
    setError('')
    setMode('video')
    setRec({ phase: 'starting' })
    try {
      if (!canEncodeVideo()) throw new Error("This browser can't encode video. Use a recent Chrome, Edge or Safari.")
      const res = await request(
        '/api/video',
        // The block belongs to the page as it was loaded, not to newer edits.
        { ...(loaded?.options ?? pageOptions), select: state.select, isolate: state.isolate, aspect: state.aspect, fill: state.fill, hover: state.hover, fps: state.fps },
        controller.signal,
      )
      let header: VideoHeader | null = null
      const blob = await recordVideo({
        response: res,
        cursor: state.cursor,
        signal: controller.signal,
        onStart: (canvas, h) => {
          header = h
          setRec({ phase: 'recording', canvas, header: h, frame: 0 })
        },
        onFrame: (frame) => setRec((r) => (r.phase === 'recording' ? { ...r, frame } : r)),
      })
      if (controller.signal.aborted) return
      setRec({ phase: 'done', blob, url: URL.createObjectURL(blob), header: header! })
    } catch (err) {
      if (controller.signal.aborted) return
      setError(message(err))
      setRec({ phase: 'idle' })
    }
  }

  // A new recording or leaving the tool frees the last video.
  const doneUrl = rec.phase === 'done' ? rec.url : ''
  useEffect(() => () => void (doneUrl && URL.revokeObjectURL(doneUrl)), [doneUrl])
  useEffect(() => () => abort.current?.abort(), [])

  // A link with a page in it loads that page.
  useEffect(() => {
    const controller = new AbortController()
    leaving.current = controller
    if (state.page.trim()) void load()
    return () => controller.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const selected = findBlock(loaded, state.select)
  const seconds = duration(state.hover)
  const stale = isStale(loaded, pageOptions)

  const sections: PanelSection[] = [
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
            <TextInput id="video-url" value={state.page} onChange={(v) => set('page', v)} placeholder="etch.app" mono />
            <Button type="submit" variant="primary" disabled={!state.page.trim() || busy}>
              Load
            </Button>
          </div>
          <p className="m-0 text-[12px] text-mute">Any public page. Then click a block, or drag an area, to record.</p>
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
          {stale && (
            <Button onClick={() => void load()} disabled={busy}>
              Reload with these settings
            </Button>
          )}
        </>
      ),
    },
    {
      id: 'block',
      title: 'Block',
      tab: 'Capture',
      controls: 1,
      content: (
        <>
          <Readout label="Rule" value={<span className="font-mono">{state.select === 'auto' && selected ? `auto → ${selected.select}` : state.select}</span>} />
          {loaded && loaded.blocks.length > 0 && (
            <ul className="m-0 flex list-none flex-col p-0">
              {loaded.blocks.slice(0, 40).map((b) => (
                <li key={b.n}>
                  <button
                    type="button"
                    onClick={() => set('select', b.select)}
                    className={clsx(
                      'flex h-control w-full items-center gap-2 rounded-control px-2 text-left text-[13px] hover:bg-hover',
                      b === selected && 'bg-hover font-medium',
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
    {
      id: 'format',
      title: 'Format',
      tab: 'Video',
      controls: 2,
      content: (
        <>
          <Segmented
            label="Aspect ratio"
            value={state.aspect}
            options={(Object.keys(VIDEO_SIZES) as VideoAspect[]).map((a) => ({ value: a, label: ASPECT_LABELS[a] }))}
            onChange={(v) => set('aspect', v)}
          />
          <Segmented
            label="Frame rate"
            value={String(state.fps) as '30' | '60'}
            options={[
              { value: '60', label: '60 fps' },
              { value: '30', label: '30 fps' },
            ]}
            onChange={(v) => set('fps', v === '30' ? 30 : 60)}
          />
          <p className="m-0 text-[12px] text-mute">
            {VIDEO_SIZES[state.aspect].width} × {VIDEO_SIZES[state.aspect].height}, {seconds.toFixed(1)} s, MP4
          </p>
        </>
      ),
    },
    {
      id: 'motion',
      title: 'Motion',
      tab: 'Video',
      controls: 4,
      content: (
        <>
          <Slider
            id="video-fill"
            label="Block size"
            value={Math.round(state.fill * 100)}
            min={FILL_RANGE[0] * 100}
            max={FILL_RANGE[1] * 100}
            step={5}
            unit="%"
            onChange={(v) => set('fill', v / 100)}
          />
          <Slider id="video-hover" label="Hover hold" value={state.hover} min={HOVER_RANGE[0]} max={HOVER_RANGE[1]} step={0.5} unit=" s" onChange={(v) => set('hover', v)} />
          <Toggle label="Only the block" checked={state.isolate} onChange={(v) => set('isolate', v)} />
          <Toggle label="Show cursor" checked={state.cursor} onChange={(v) => set('cursor', v)} />
        </>
      ),
    },
    {
      id: 'record',
      title: 'Record',
      tab: 'Video',
      controls: 1,
      content: (
        <Button variant="primary" onClick={() => void record()} disabled={!state.page.trim() || busy}>
          {rec.phase === 'done' ? 'Record again' : 'Record'}
        </Button>
      ),
    },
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
            Optional. Without it, videos are free within a limit (5 an hour). With the server's ETCH_TOKEN there is no limit. Kept in this browser
            only, never in links or history.
          </p>
        </>
      ),
    },
  ]

  const filename = exportBaseName(state.name, loaded?.title ? `${loaded.title}-video` : 'video')
  const exports: ExportAction[] = [
    {
      id: 'mp4',
      label: 'Download MP4',
      done: `Downloaded ${filename}.mp4`,
      disabled: rec.phase !== 'done',
      run: () => {
        if (rec.phase === 'done') downloadBlob(rec.blob, `${filename}.mp4`)
      },
    },
  ]

  const picker = loading ? (
    <div className="p-6">
      <PageSkeleton />
    </div>
  ) : loaded ? (
    <div className="px-6 pt-10 pb-20">
      <PagePicker page={loaded} selected={selected} busy={busy} onPick={(b) => set('select', b.select)} />
    </div>
  ) : (
    <PageStart
      tool="video"
      value={state.page}
      onChange={(v) => set('page', v)}
      onSubmit={() => void load()}
      title="Which page do you want to record?"
      text="Load it, pick a block, and get an MP4 of its hover animation."
      error={error}
    />
  )
  const toolbar =
    mode === 'pick' && loaded && selected && !loading ? (
      <Button variant="primary" className="h-bar px-4 shadow-pop" onClick={() => void record()} disabled={busy}>
        Record this block
      </Button>
    ) : loaded && error && !busy && mode === 'pick' ? (
      <Notice>{error}</Notice>
    ) : undefined

  const size = rec.phase === 'recording' || rec.phase === 'done' ? rec.header : VIDEO_SIZES[state.aspect]
  const ratio = size.width / size.height
  // The stage fits the window: as wide as the canvas allows, never taller than the space under the toolbar.
  const stageStyle = { aspectRatio: `${size.width} / ${size.height}`, width: `min(100%, calc((100dvh - 160px) * ${ratio}))` }
  const video = (
    <div className="flex min-h-full flex-col items-center justify-center gap-4 p-6">
      {rec.phase === 'starting' && <div aria-busy="true" aria-label="Loading the page" className="skeleton rounded-frame" style={stageStyle} />}
      {rec.phase === 'recording' && (
        <>
          <LiveCanvas canvas={rec.canvas} style={stageStyle} />
          <Progress value={(rec.frame + 1) / rec.header.frames} style={{ width: stageStyle.width }} />
        </>
      )}
      {rec.phase === 'done' && (
        <video key={rec.url} src={rec.url} className="rounded-frame bg-black" style={stageStyle} autoPlay loop muted playsInline controls />
      )}
      {rec.phase === 'idle' && (
        <Empty
          title={selected ? 'Ready to record' : 'Pick a block first'}
          text={selected ? `${size.width} × ${size.height} at ${state.fps} fps, ${seconds.toFixed(1)} s.` : 'Load a page and click the block to record.'}
          error={error}
          action={
            selected ? (
              <Button variant="primary" onClick={() => void record()}>
                Record
              </Button>
            ) : undefined
          }
        />
      )}
    </div>
  )

  return (
    <ToolLayout
      toolId="video"
      canvas={mode === 'pick' ? picker : video}
      toolbar={toolbar}
      view={
        loaded ? (
        <div className="w-56">
          <Segmented
            label="View"
            value={mode}
            options={[
              { value: 'pick', label: 'Pick block' },
              { value: 'video', label: 'Video' },
            ]}
            onChange={setMode}
          />
        </div>
        ) : undefined
      }
      startTab="Capture"
      left={[]}
      right={loaded || loading ? sections : sections.filter((s) => s.id !== 'page' && s.id !== 'block' && s.id !== 'record')}
      exports={exports}
    />
  )
}

/** Shows the recorder's own canvas, so the video appears frame by frame as it's made. */
function LiveCanvas({ canvas, style }: { canvas: HTMLCanvasElement; style: React.CSSProperties }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = box.current
    if (!el) return
    el.append(canvas)
    return () => canvas.remove()
  }, [canvas])
  return <div ref={box} aria-label="Recording" className="overflow-hidden rounded-frame bg-black" style={style} />
}

/** A thin bar that fills as frames are encoded. */
function Progress({ value, style }: { value: number; style: React.CSSProperties }) {
  return (
    <div role="progressbar" aria-label="Recording" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)} className="h-1 overflow-hidden rounded-full bg-field" style={style}>
      <div className="h-full origin-left rounded-full bg-accent transition-transform duration-100 ease-out" style={{ transform: `scaleX(${value})` }} />
    </div>
  )
}

function Empty({ title, text, error, action }: { title: string; text: string; error?: string; action?: React.ReactNode }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-center">
      <p className="m-0 text-[14px] font-medium">{title}</p>
      <p className="m-0 max-w-[380px] text-[13px] text-mute">{text}</p>
      {error && <p className="m-0 max-w-[420px] text-[13px] text-warn">{error}</p>}
      {action}
    </div>
  )
}

const withScheme = (u: string) => (/^https?:\/\//i.test(u) ? u : `https://${u}`)
const message = (err: unknown) => (err instanceof Error ? err.message : String(err))
