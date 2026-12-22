import clsx from 'clsx'
import { useEffect, useRef, useState } from 'react'
import { copyBlobToClipboard, canCopyImages, downloadBlob } from '../../../core/export.ts'
import { encodeImage, fitWidth, formatBytes } from '../../../core/image.ts'
import { exportBaseName, IMAGE_FORMATS, type ImageState } from '../../../core/types.ts'
import { zip as packZip } from '../../../core/zip.ts'
import { Button, IconButton, NumberInput, Readout, Row, Segmented, Slider } from '../../components/controls.tsx'
import type { ExportAction } from '../../components/ExportMenu.tsx'
import { CloseIcon, PlusIcon } from '../../components/icons.tsx'
import { ToolLayout } from '../../components/ToolLayout.tsx'
import { useDebounced } from '../../useDebounced.ts'
import { DropTarget } from '../../components/DropTarget.tsx'
import type { ToolProps } from '../types.ts'

interface Item {
  id: number
  file: File
  bitmap: ImageBitmap
}

interface Result {
  /** The settings it was made with, so a stale result is never exported. */
  key: string
  blob?: Blob
  url?: string
  error?: string
}

const FORMAT_NAME = { png: 'PNG', jpeg: 'JPEG', webp: 'WebP' } as const
const EXTENSION = { png: 'png', jpeg: 'jpg', webp: 'webp' } as const
const WIDTHS = [0, 1920, 1280, 640]
let nextId = 1

/** Everything that changes the encoded file. */
const settingsKey = ({ format, quality, width }: ImageState) => `${format} ${format === 'png' ? '' : quality} ${width}`

/** Convert, compress and resize images on a canvas, one or many at a time. */
export function ImageTool({ state, onChange }: ToolProps<'image'>) {
  const set = <K extends keyof ImageState>(k: K, v: ImageState[K]) => onChange({ ...state, [k]: v })
  const [items, setItems] = useState<Item[]>([])
  const [selected, setSelected] = useState(0)
  const [failed, setFailed] = useState<string[]>([])
  const [results, setResults] = useState<Record<number, Result>>({})
  const picker = useRef<HTMLInputElement>(null)

  async function add(files: Iterable<File>) {
    const loaded: Item[] = []
    const bad: string[] = []
    for (const file of files) {
      try {
        loaded.push({ id: nextId++, file, bitmap: await createImageBitmap(file) })
      } catch {
        bad.push(file.name)
      }
    }
    setFailed(bad)
    if (!loaded.length) return
    setItems((prev) => [...prev, ...loaded])
    setSelected(loaded[0].id)
  }

  function remove(item: Item) {
    const url = results[item.id]?.url
    if (url) URL.revokeObjectURL(url)
    item.bitmap.close()
    setItems((prev) => prev.filter((i) => i !== item))
    setResults((prev) => Object.fromEntries(Object.entries(prev).filter(([id]) => Number(id) !== item.id)))
  }

  // Leaving the tool frees every decoded image and preview.
  const held = useRef({ items, results })
  useEffect(() => {
    held.current = { items, results }
  })
  useEffect(
    () => () => {
      for (const { bitmap } of held.current.items) bitmap.close()
      for (const { url } of Object.values(held.current.results)) if (url) URL.revokeObjectURL(url)
    },
    [],
  )

  const [settled] = useDebounced(state, 200)
  const { format, quality, width } = settled
  const key = settingsKey(settled)
  useEffect(() => {
    let live = true
    void (async () => {
      // One at a time: big photos would otherwise all be decoded at once.
      for (const item of items) {
        let result: Result
        try {
          const blob = await encodeImage(item.bitmap, format, quality, width)
          result = { key, blob, url: URL.createObjectURL(blob) }
        } catch (err) {
          result = { key, error: err instanceof Error ? err.message : String(err) }
        }
        if (!live) {
          if (result.url) URL.revokeObjectURL(result.url)
          return
        }
        setResults((prev) => {
          const old = prev[item.id]?.url
          if (old) setTimeout(() => URL.revokeObjectURL(old), 1000)
          return { ...prev, [item.id]: result }
        })
      }
    })()
    return () => {
      live = false
    }
  }, [items, format, quality, width, key])

  const ready = items.length > 0 && settingsKey(state) === key && items.every((i) => results[i.id]?.key === key && results[i.id].blob)
  const current = items.find((i) => i.id === selected) ?? items[0]
  const shown = current && results[current.id]
  const total = (pick: (i: Item) => number) => items.reduce((n, i) => n + pick(i), 0)
  const before = total((i) => i.file.size)
  const after = total((i) => results[i.id]?.blob?.size ?? 0)

  const named = (item: Item) => `${item.file.name.replace(/\.[^.]+$/, '') || 'image'}.${EXTENSION[state.format]}`
  const single = current ? (state.name.trim() ? `${exportBaseName(state.name, 'image')}.${EXTENSION[state.format]}` : named(current)) : ''
  const zipName = `${exportBaseName(state.name, 'images')}.zip`

  async function zip() {
    const used = new Set<string>()
    const entries = await Promise.all(
      items.map(async (item) => {
        let name = named(item)
        for (let n = 2; used.has(name); n++) name = named(item).replace(/(\.[^.]+)$/, `-${n}$1`)
        used.add(name)
        return { name, data: new Uint8Array(await results[item.id].blob!.arrayBuffer()) }
      }),
    )
    downloadBlob(new Blob([packZip(entries)], { type: 'application/zip' }), zipName)
  }

  const exports: ExportAction[] = [
    ...(items.length > 1 ? [{ id: 'zip', label: `Download all ${items.length} as ZIP`, short: 'Download all', done: `Downloaded ${zipName}`, disabled: !ready, run: zip }] : []),
    { id: 'one', label: `Download ${FORMAT_NAME[state.format]}`, done: `Downloaded ${single}`, disabled: !ready, run: () => downloadBlob(shown!.blob!, single) },
    {
      id: 'copy',
      label: 'Copy as PNG',
      done: 'Image copied',
      disabled: !ready || !canCopyImages(),
      run: () => copyBlobToClipboard(encodeImage(current!.bitmap, 'png', 100, state.width)),
    },
  ]

  const canvas = (
    <DropTarget
      tool="image"
      accept="image/*"
      multiple
      onFiles={(f) => void add(f)}
      title="Drop images here"
      hint="Or paste them. They stay in this browser."
      empty={!current}
      pickerRef={picker}
    >
      {current && (
        <div className="flex h-full min-h-0 flex-col">
          <div className="flex min-h-0 flex-1 items-center justify-center p-6">
            {shown?.url ? (
              <img src={shown.url} alt={current.file.name} className="checker max-h-full max-w-full object-contain" />
            ) : shown?.error ? (
              <p role="alert" className="m-0 max-w-80 text-center text-del-ink">{shown.error}</p>
            ) : (
              <div className="skeleton size-full max-w-xl rounded-frame" />
            )}
          </div>
          <ul className="m-0 max-h-[40%] shrink-0 list-none overflow-y-auto p-2">
            {items.map((item) => {
              const out = results[item.id]?.blob
              const change = out ? Math.round((out.size / item.file.size - 1) * 100) : 0
              const size = fitWidth(item.bitmap, state.width)
              return (
                <li key={item.id} className={clsx('flex items-center rounded-control pr-1', item === current ? 'bg-hover' : 'hover:bg-field')}>
                  <button type="button" onClick={() => setSelected(item.id)} className="flex h-pane min-w-0 flex-1 items-center gap-4 px-3 text-left">
                    <span className="min-w-0 flex-1 truncate">{item.file.name}</span>
                    <span className="font-mono text-[12px] text-faint tabular-nums max-sm:hidden">
                      {size.width} × {size.height}
                    </span>
                    <span className="font-mono text-[12px] text-mute tabular-nums">
                      {formatBytes(item.file.size)} → {out ? formatBytes(out.size) : '…'}
                    </span>
                    <span className={clsx('w-12 text-right font-mono text-[12px] tabular-nums', change < 0 ? 'text-add-ink' : 'text-mute')}>
                      {out ? `${change > 0 ? '+' : ''}${change}%` : ''}
                    </span>
                  </button>
                  <IconButton label={`Remove ${item.file.name}`} onClick={() => remove(item)}>
                    <CloseIcon size={14} />
                  </IconButton>
                </li>
              )
            })}
            <li>
              <Button variant="ghost" onClick={() => picker.current?.click()}>
                <PlusIcon size={14} />
                Add images
              </Button>
            </li>
          </ul>
        </div>
      )}
      {failed.length > 0 && (
        <p role="alert" className="absolute inset-x-6 top-4 m-0 text-center text-del-ink">
          This browser can't open {failed.join(', ')}.
        </p>
      )}
    </DropTarget>
  )

  return (
    <ToolLayout
      toolId="image"
      canvas={canvas}
      right={[
        {
          id: 'format',
          title: 'Format',
          controls: 2,
          content: (
            <>
              <Segmented label="Format" value={state.format} options={IMAGE_FORMATS.map((f) => ({ value: f, label: FORMAT_NAME[f] }))} onChange={(v) => set('format', v)} />
              {state.format === 'png' ? (
                <p className="m-0 text-[12px] text-mute">PNG keeps every pixel. JPEG and WebP make smaller files.</p>
              ) : (
                <Slider id="image-quality" label="Quality" value={state.quality} min={1} max={100} onChange={(v) => set('quality', v)} />
              )}
            </>
          ),
        },
        {
          id: 'size',
          title: 'Size',
          controls: 2,
          content: (
            <>
              <Segmented
                label="Widest"
                value={String(WIDTHS.includes(state.width) ? state.width : '')}
                options={WIDTHS.map((w) => ({ value: String(w), label: w ? String(w) : 'Original' }))}
                onChange={(v) => set('width', Number(v))}
              />
              <Row label="Max width" htmlFor="image-width">
                <NumberInput id="image-width" value={state.width || current?.bitmap.width || 0} min={0} max={16384} unit="px" onChange={(v) => set('width', Math.round(v))} />
              </Row>
              <p className="m-0 text-[12px] text-mute">The height follows. Smaller images keep their size.</p>
            </>
          ),
        },
        ...(items.length
          ? [
              {
                id: 'total',
                title: items.length > 1 ? `${items.length} images` : 'Result',
                controls: 0,
                content: (
                  <>
                    <Readout label="Before" value={formatBytes(before)} />
                    <Readout label="After" value={ready ? formatBytes(after) : '…'} />
                  </>
                ),
              },
            ]
          : []),
      ]}
      exports={exports}
    />
  )
}
