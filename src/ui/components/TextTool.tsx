import clsx from 'clsx'
import type { ReactNode } from 'react'
import { copyTextToClipboard, downloadText } from '../../core/export.ts'
import { exportBaseName } from '../../core/types.ts'
import { Button } from './controls.tsx'
import type { ExportAction } from './ExportMenu.tsx'
import type { PanelSection } from './SettingsPanel.tsx'
import { OVERLAY_CLEARANCE, useNarrow } from '../shell.ts'
import { ToolLayout } from './ToolLayout.tsx'

export interface TextToolError {
  message: string
  line?: number
  column?: number
}

/**
 * Shared layout for text-in/text-out tools: an input pane and an output pane
 * side by side on the canvas (stacked when the canvas is narrow), presets in
 * the left panel and options in the right one. Exports copy or download the
 * output; a successful export saves the tool's state to history like any tool.
 */
export function TextTool({
  toolId,
  docName,
  fallbackName,
  extension,
  mime = 'text/plain',
  input,
  onInput,
  inputLabel = 'Input',
  inputPlaceholder = 'Paste or type here',
  output,
  outputText,
  outputLabel = 'Output',
  error,
  onUseOutput,
  inputMeta,
  outputMeta,
  left = [],
  right = [],
  extraExports = [],
  exports: exportsOverride,
  inputView,
  wrapInput = false,
  onDropFile,
}: {
  toolId: string
  /** The document name from the title pill; names downloads. */
  docName: string
  fallbackName: string
  extension: string
  mime?: string
  /** Omit for generators with no input (lorem ipsum). */
  input?: string
  onInput?: (value: string) => void
  inputLabel?: string
  inputPlaceholder?: string
  /** Custom output view (tree, table, glyphs); defaults to the plain output text. */
  output?: ReactNode
  /** The text that Copy and Download use. */
  outputText: string
  outputLabel?: string
  error?: TextToolError | null
  /** "Use as input": feed the output back in (e.g. decode what you encoded). */
  onUseOutput?: () => void
  inputMeta?: ReactNode
  outputMeta?: ReactNode
  left?: PanelSection[]
  right?: PanelSection[]
  extraExports?: ExportAction[]
  /** Replaces the default Copy output / Download actions entirely. */
  exports?: ExportAction[]
  /** Replaces the input textarea (e.g. a file drop area); the pane header stays. */
  inputView?: ReactNode
  /** Soft-wrap the input (long single-line values like tokens). */
  wrapInput?: boolean
  /** Lets a file be dropped on the input textarea (e.g. an .svg file). */
  onDropFile?: (file: File) => void
}) {
  const filename = `${exportBaseName(docName, fallbackName)}.${extension}`
  const empty = !outputText || !!error
  const exports: ExportAction[] = exportsOverride ?? [
    { id: 'copy', label: 'Copy output', done: 'Output copied', disabled: empty, run: () => copyTextToClipboard(outputText) },
    {
      id: 'download',
      label: `Download .${extension}`,
      done: `Downloaded ${filename}`,
      disabled: empty,
      run: () => downloadText(outputText, filename, mime),
    },
    ...extraExports,
  ]

  const narrow = useNarrow()
  const hasInput = (input !== undefined && onInput !== undefined) || inputView !== undefined

  const canvas = (
    <div className="@container h-full">
      {/* On narrow screens the top padding clears the floating tool name and Export pills. */}
      <div
        className="flex h-full min-h-0 flex-col p-3 @xl:p-8"
        style={narrow ? { paddingTop: OVERLAY_CLEARANCE } : undefined}
      >
      <div
        className={clsx(
          'grid min-h-[480px] flex-1 overflow-hidden rounded-frame border border-line bg-panel shadow-frame',
          // Side by side once the canvas is ~560px wide (both panels open at 1280px still fits).
          hasInput && '@xl:grid-cols-2',
        )}
      >
        {hasInput && (
          <Pane title={inputLabel} meta={inputMeta ?? <Count text={input} />} divider={false}>
            {inputView ?? (
            <textarea
              aria-label={inputLabel}
              value={input}
              placeholder={inputPlaceholder}
              wrap={wrapInput ? 'soft' : 'off'}
              spellCheck={false}
              autoCorrect="off"
              autoCapitalize="off"
              autoComplete="off"
              data-gramm="false"
              onKeyDown={(e) => {
                if (e.key !== 'Tab' || e.shiftKey || e.metaKey || e.ctrlKey || e.altKey) return
                e.preventDefault()
                e.currentTarget.setRangeText('  ', e.currentTarget.selectionStart, e.currentTarget.selectionEnd, 'end')
                onInput?.(e.currentTarget.value)
              }}
              onChange={(e) => onInput?.(e.target.value)}
              onDragOver={onDropFile ? (e) => e.dataTransfer.types.includes('Files') && e.preventDefault() : undefined}
              onDrop={
                onDropFile
                  ? (e) => {
                      const file = e.dataTransfer.files[0]
                      if (!file) return
                      e.preventDefault()
                      onDropFile(file)
                    }
                  : undefined
              }
              className={clsx(
                'min-h-64 w-full flex-1 resize-none bg-sunken px-4 py-3 font-mono text-[13px] leading-relaxed outline-none placeholder:text-mute focus:shadow-[inset_2px_0_0_var(--primary)]',
                wrapInput && 'break-all',
              )}
            />
            )}
          </Pane>
        )}
        <Pane
          title={outputLabel}
          meta={error ? null : (outputMeta ?? <Count text={outputText} />)}
          divider={hasInput}
          action={
            onUseOutput && !empty ? (
              <Button variant="ghost" onClick={onUseOutput} title="Replace the input with this output">
                Use as input
              </Button>
            ) : null
          }
        >
          {error ? (
            <div className="min-h-64 flex-1 bg-del-bg/40 px-4 py-3 font-mono text-[13px] text-del-ink" role="alert">
              {error.line !== undefined && `Line ${error.line}, column ${error.column}: `}
              {error.message}
            </div>
          ) : (
            <div className="min-h-64 flex-1 overflow-auto">
              {output ?? (
                <pre className="m-0 px-4 py-3 font-mono text-[13px] leading-relaxed whitespace-pre select-text">
                  {outputText || <span className="text-mute">Nothing to show yet.</span>}
                </pre>
              )}
            </div>
          )}
        </Pane>
      </div>
      </div>
    </div>
  )

  return <ToolLayout toolId={toolId} canvas={canvas} left={left} right={right} exports={exports} />
}

function Pane({
  title,
  meta,
  action,
  divider,
  children,
}: {
  title: string
  meta?: ReactNode
  action?: ReactNode
  divider: boolean
  children: ReactNode
}) {
  return (
    <section
      aria-label={title}
      className={clsx('flex min-h-0 min-w-0 flex-col', divider && 'border-t border-line @xl:border-t-0 @xl:border-l')}
    >
      <div className="flex h-bar shrink-0 items-center gap-3 border-b border-line pr-0.5 pl-4 whitespace-nowrap">
        <h2 className="m-0 shrink-0 text-[13px] font-semibold">{title}</h2>
        {meta && <span className="min-w-0 truncate text-[12px] text-mute tabular-nums">{meta}</span>}
        <span className="ml-auto flex shrink-0">{action}</span>
      </div>
      {children}
    </section>
  )
}

function Count({ text = '' }: { text?: string }) {
  if (!text) return null
  const lines = text.split('\n').length
  return (
    <>
      {text.length.toLocaleString()} chars · {lines.toLocaleString()} {lines === 1 ? 'line' : 'lines'}
    </>
  )
}
