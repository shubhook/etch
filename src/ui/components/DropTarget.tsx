import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Button } from './controls.tsx'
import type { ToolId } from '../../core/types.ts'
import { Engraving } from '../home/Engraving.tsx'

/**
 * A work area that takes files: dropped anywhere on it, pasted, or chosen.
 * While `empty`, it shows what to do; afterwards it shows its children.
 */
export function DropTarget({
  tool,
  accept,
  multiple = false,
  onFiles,
  title,
  hint,
  empty,
  pickerRef,
  children,
}: {
  /** Whose object to show while empty. */
  tool: ToolId
  accept: string
  multiple?: boolean
  onFiles: (files: File[]) => void
  title: string
  hint: string
  empty: boolean
  /** The file input, so other buttons can open it. */
  pickerRef?: RefObject<HTMLInputElement | null>
  children?: ReactNode
}) {
  const own = useRef<HTMLInputElement>(null)
  const picker = pickerRef ?? own
  const [dragging, setDragging] = useState(false)
  const latest = useRef(onFiles)
  useEffect(() => {
    latest.current = onFiles
  })
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const files = [...(e.clipboardData?.files ?? [])]
      if (files.length) latest.current(files)
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [])

  return (
    <div
      className="relative h-full"
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setDragging(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        const files = [...e.dataTransfer.files]
        if (files.length) onFiles(multiple ? files : files.slice(0, 1))
      }}
    >
      {empty && (
        <div className="flex h-full flex-col items-center justify-center p-6 text-center">
            <Engraving tool={tool} className="min-h-0 w-full max-w-[640px] flex-1 lg:max-h-[52%]" />
            <p className="m-0 mt-2 mb-1 text-[22px] leading-7 font-medium tracking-[-0.02em]">{title}</p>
            <p className="m-0 mb-4 text-mute">{hint}</p>
            <Button variant="primary" onClick={() => picker.current?.click()}>
              {multiple ? 'Choose images' : 'Choose image'}
            </Button>
        </div>
      )}
      {children}
      {dragging && (
        <div className="pointer-events-none absolute inset-3 z-10 flex items-center justify-center rounded-card border border-dashed border-ink bg-scrim text-[14px] font-medium">Drop to add</div>
      )}
      <input
        ref={picker}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          const files = [...(e.target.files ?? [])]
          if (files.length) onFiles(files)
          e.target.value = ''
        }}
      />
    </div>
  )
}
