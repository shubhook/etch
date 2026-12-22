import clsx from 'clsx'
import type { ReactNode } from 'react'
import { toast } from 'sonner'
import { copyTextToClipboard, downloadText } from '../../core/export.ts'
import { exportBaseName, type ToolId } from '../../core/types.ts'
import { Button } from './controls.tsx'
import { Highlighted, type HighlightLang } from './Highlighted.tsx'
import type { ExportAction } from './ExportMenu.tsx'
import type { PanelSection } from './SettingsPanel.tsx'
import { ToolLayout } from './ToolLayout.tsx'

export interface TextToolError {
  message: string
  line?: number
  column?: number
}

/**
 * Shared layout for text-in/text-out tools: an input pane and an output pane
 * that fill the work area side by side (stacked when it is narrow).
 * Exports copy or download the output; a successful export saves the tool's
 * state to history like any tool.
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
  language,
  bar,
  stacked = false,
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
}: {
  toolId: ToolId
  /** The document name from the export menu; names downloads. */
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
  /** Colors the default output view as this language. */
  language?: HighlightLang
  /** Puts the settings in one row above the panes instead of a panel (see ToolLayout). */
  bar?: boolean
  /** Puts a short input (one field) above the output instead of beside it. */
  stacked?: boolean
  outputLabel?: string
  error?: TextToolError | null
  /** "Use as input": feed the output back in (e.g. decode what you encoded). */
  onUseOutput?: () => void
  inputMeta?: ReactNode
  /** Beside the output's title. Defaults to its length; null shows nothing. */
  outputMeta?: ReactNode
  left?: PanelSection[]
  right?: PanelSection[]
  extraExports?: ExportAction[]
  /** Replaces the default Copy output / Download actions entirely. */
  exports?: ExportAction[]
  /** Replaces the input textarea (e.g. a file drop area); the pane header stays. */
  inputView?: ReactNode
  /** Soft-wrap the input: anywhere (long single-line values like tokens) or between words (prose). */
  wrapInput?: boolean | 'words'
}) {
  const filename = `${exportBaseName(docName, fallbackName)}.${extension}`
  const empty = !outputText || !!error
  const exports: ExportAction[] = exportsOverride ?? [
    { id: 'copy', label: 'Copy output', short: 'Copy', done: 'Output copied', disabled: empty, run: () => copyTextToClipboard(outputText) },
    {
      id: 'download',
      label: `Download .${extension}`,
      done: `Downloaded ${filename}`,
      disabled: empty,
      run: () => downloadText(outputText, filename, mime),
    },
    ...extraExports,
  ]

  const hasInput = (input !== undefined && onInput !== undefined) || inputView !== undefined

  const canvas = (
    <div className="@container h-full">
      <div
        className={clsx(
          // Stacked panes each keep a usable height and the work area scrolls.
          'grid h-full min-h-[560px] gap-2',
          // Side by side once the work area is ~640px wide.
          !hasInput ? 'min-h-0' : stacked ? 'min-h-0 grid-rows-[auto_minmax(320px,1fr)]' : 'grid-rows-2 @2xl:min-h-0 @2xl:grid-cols-2 @2xl:grid-rows-1',
        )}
      >
        {hasInput && (
          <Pane title={inputLabel} meta={inputMeta ?? <Count text={input} />} action={!inputView && onInput && <InputAction value={input ?? ''} onChange={onInput} />}>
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
              onDragOver={(e) => e.dataTransfer.types.includes('Files') && e.preventDefault()}
              onDrop={(e) => {
                const file = e.dataTransfer.files[0]
                if (!file) return
                e.preventDefault()
                if (file.size > 5e6) return void toast.error('That file is too big to open here')
                void file.text().then((text) => (text.includes('\0') ? toast.error("That file isn't text") : onInput?.(text)))
              }}
              className={clsx(
                'min-h-0 w-full flex-1 resize-none bg-transparent px-5 py-3 font-mono text-[13px] leading-[22px] outline-none',
                wrapInput === true && 'break-all',
              )}
            />
            )}
          </Pane>
        )}
        <Pane
          title={outputLabel}
          meta={error ? null : outputMeta === undefined ? <Count text={outputText} /> : outputMeta}
          action={
            onUseOutput && !empty ? (
              <Button variant="ghost" onClick={onUseOutput} title="Replace the input with this output">
                Use as input
              </Button>
            ) : null
          }
        >
          {error ? (
            <div className="mx-5 mt-3 rounded-control bg-del-bg px-3 py-2 font-mono text-[13px] text-del-ink" role="alert">
              {error.line !== undefined && `Line ${error.line}, column ${error.column}: `}
              {error.message}
            </div>
          ) : (
            <div className="min-h-0 flex-1 overflow-auto">
              {output ?? (
                <pre className="m-0 px-5 py-3 font-mono text-[13px] leading-[22px] whitespace-pre select-text">
                  {outputText ? (
                    <Highlighted text={outputText} lang={language} />
                  ) : (
                    <span className="text-faint">{hasInput ? 'The result shows up here.' : 'Nothing to show yet.'}</span>
                  )}
                </pre>
              )}
            </div>
          )}
        </Pane>
      </div>
    </div>
  )

  return <ToolLayout toolId={toolId} canvas={canvas} bar={bar} left={left} right={right} exports={exports} />
}

function Pane({
  title,
  meta,
  action,
  children,
}: {
  title: string
  meta?: ReactNode
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <section aria-label={title} className="pane flex min-h-0 min-w-0 flex-col overflow-hidden">
      <div className="flex h-pane shrink-0 items-center gap-3 pr-3 pl-5 whitespace-nowrap">
        <h2 className="m-0 shrink-0 text-[13px] font-medium">{title}</h2>
        {meta && <span className="min-w-0 truncate text-[12px] text-faint tabular-nums">{meta}</span>}
        <span className="ml-auto flex shrink-0">{action}</span>
      </div>
      {children}
    </section>
  )
}

/** Paste while the field is empty, Clear once it isn't. Clearing can be undone. */
function InputAction({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  if (value)
    return (
      <Button
        variant="ghost"
        onClick={() => {
          onChange('')
          toast('Input cleared', { action: { label: 'Undo', onClick: () => onChange(value) } })
        }}
      >
        Clear
      </Button>
    )
  return (
    <Button
      variant="ghost"
      onClick={() =>
        navigator.clipboard.readText().then(
          (text) => (text ? onChange(text) : toast.error('The clipboard has no text')),
          () => toast.error("The browser didn't allow reading the clipboard. Paste into the field instead."),
        )
      }
    >
      Paste
    </Button>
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
