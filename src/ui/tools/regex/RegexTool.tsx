import clsx from 'clsx'
import { useMemo } from 'react'
import { REGEX_PATTERNS, REGEX_SYNTAX, searchPatterns, type RegexPattern } from '../../../core/regex/patterns.ts'
import { cleanFlags, compileRegex, escapeRegex, FLAG_INFO, REGEX_FLAGS, segments, type RegexFlag, type RegexMatch } from '../../../core/regex/regex.ts'
import { ESCAPE_TARGETS, REGEX_MODES, type RegexState } from '../../../core/types.ts'
import { Button, Readout, Row, TextInput, Toggle } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'
import { GroupHeading } from '../net/ValueRows.tsx'
import { optionSection } from '../text/kit.tsx'
import { FillTextarea, NumberedList } from '../data/kit.tsx'
import { paneInput } from '../gen/form.tsx'
import { useRegexJob, type RegexJob } from './useRegexJob.ts'

const MODE_INFO = {
  test: { name: 'Test', glyph: '/.*/' },
  extract: { name: 'Extract matches', glyph: '→[]' },
  split: { name: 'Split', glyph: 'a|b' },
  escape: { name: 'Escape', glyph: '\\.' },
  patterns: { name: 'Common patterns', glyph: 'ref' },
} as const

const ESCAPE_INFO = {
  pattern: { name: 'For a regex field', glyph: '\\.' },
  js: { name: 'As a /literal/', glyph: '/ /' },
  string: { name: 'Inside a string', glyph: '"\\\\"' },
} as const

/** Matches shown in the list; highlighting covers every match found. */
const LIST_LIMIT = 500
const MATCH_LIMIT = 5000

/** Regex tester, match extractor, splitter, escaper and a pattern reference. */
export function RegexTool({ state, onChange }: ToolProps<'regex'>) {
  const set = <K extends keyof RegexState>(k: K, v: RegexState[K]) => onChange({ ...state, [k]: v })
  const mode = state.mode
  const flags = cleanFlags(state.flags)
  const usesPattern = mode === 'test' || mode === 'extract' || mode === 'split'
  // Compiling is cheap and safe on the main thread; matching runs in the worker.
  const compiled = useMemo(() => (usesPattern && !(mode === 'split' && state.literal) ? compileRegex(state.pattern, flags) : null), [usesPattern, mode, state.literal, state.pattern, flags])
  const compileError = compiled && 'error' in compiled ? compiled.error : null

  const job: RegexJob | null =
    !usesPattern || compileError || (!state.pattern && mode !== 'split')
      ? null
      : mode === 'test'
        ? { kind: 'test', pattern: state.pattern, flags, text: state.text, limit: MATCH_LIMIT }
        : mode === 'extract'
          ? { kind: 'extract', pattern: state.pattern, flags, text: state.text, options: { group: state.group, unique: state.unique } }
          : { kind: 'split', pattern: state.pattern, flags, text: state.text, options: { literal: state.literal, trim: state.trim, removeEmpty: state.removeEmpty } }
  const run = useRegexJob(job)
  const reply = run.status === 'done' ? run.reply : run.status === 'running' ? run.last : null
  const timedOut = run.status === 'timeout'

  const modeSection = optionSection({
    id: 'mode',
    title: 'Mode',
    value: mode,
    options: REGEX_MODES.map((m) => ({ value: m, ...MODE_INFO[m] })),
    onChange: (v) => set('mode', v),
  })

  if (mode === 'escape') {
    const out = escapeRegex(state.text, state.escapeTarget)
    return (
      <TextTool
        toolId="regex"
        docName={state.name}
        fallbackName="escaped"
        extension="txt"
        input={state.text}
        onInput={(v) => set('text', v)}
        inputLabel="Text"
        inputPlaceholder="Text to match literally, e.g. $4.99 (USD)"
        outputLabel="Escaped"
        outputText={out}
        left={[
          modeSection,
          optionSection({
            id: 'target',
            title: 'Escape',
            value: state.escapeTarget,
            options: ESCAPE_TARGETS.map((t) => ({ value: t, ...ESCAPE_INFO[t] })),
            onChange: (v) => set('escapeTarget', v),
          }),
        ]}
        right={[
          {
            id: 'about',
            title: 'What gets escaped',
            controls: 0,
            content: (
              <p className="m-0 text-[12px] leading-relaxed text-mute">
                Every character with a meaning in a pattern: <code className="font-mono text-ink">{'. * + ? ^ $ { } ( ) | [ ] \\'}</code>. A /literal/ also escapes /. Inside a
                string, backslashes are doubled for new RegExp("…").
              </p>
            ),
          },
        ]}
      />
    )
  }

  if (mode === 'patterns') return <Patterns state={state} onChange={onChange} modeSection={modeSection} />

  const error = compileError
    ? { message: compileError }
    : timedOut
      ? { message: 'Stopped after 1.5 s. The pattern probably backtracks catastrophically on this text, e.g. nested quantifiers like (a+)+.' }
      : reply?.kind === 'error'
        ? { message: reply.message }
        : null

  const matches = reply?.kind === 'test' ? reply.result.matches : []
  const list = reply?.kind === 'list' ? reply.items : []
  const outputText =
    mode === 'test'
      ? JSON.stringify(
          matches.map((m) => ({ match: m.text, index: m.index, groups: m.groups.map((g) => g.value ?? null) })),
          null,
          2,
        )
      : list.join('\n')

  const input = (
    <div className="flex min-h-64 flex-1 flex-col gap-3 bg-sunken p-4">
      <PatternField state={state} flags={flags} set={set} invalid={!!compileError} label={mode === 'split' ? 'Separator' : 'Pattern'} />
      <FillTextarea label="Test text" value={state.text} onChange={(v) => set('text', v)} placeholder="Text to search" />
    </div>
  )

  const right = [
    ...(mode === 'split'
      ? [
          {
            id: 'split',
            title: 'Split',
            controls: 3,
            content: (
              <>
                <Toggle label="Separator is plain text" checked={state.literal} onChange={(v) => set('literal', v)} />
                <Toggle label="Trim each part" checked={state.trim} onChange={(v) => set('trim', v)} />
                <Toggle label="Drop empty parts" checked={state.removeEmpty} onChange={(v) => set('removeEmpty', v)} />
              </>
            ),
          },
        ]
      : []),
    ...(mode === 'extract'
      ? [
          {
            id: 'extract',
            title: 'Extract',
            controls: 2,
            content: (
              <>
                <Row label="Group" htmlFor="regex-group">
                  <TextInput id="regex-group" value={state.group} onChange={(v) => set('group', v)} placeholder="0 = whole match" mono />
                </Row>
                <p className="m-0 text-[12px] text-mute">0 for the whole match, a group number, or a group name.</p>
                <Toggle label="Unique values only" checked={state.unique} onChange={(v) => set('unique', v)} />
              </>
            ),
          },
        ]
      : []),
    ...(!(mode === 'split' && state.literal)
      ? [
          {
            id: 'flags',
            title: 'Flags',
            controls: REGEX_FLAGS.length,
            content: (
              <>
                {REGEX_FLAGS.filter((f) => !(mode !== 'test' && f === 'g')).map((f) => (
                  <Toggle key={f} label={`${f} · ${FLAG_INFO[f]}`} checked={flags.includes(f)} onChange={(v) => set('flags', toggleFlag(flags, f, v))} />
                ))}
                {mode !== 'test' && <p className="m-0 text-[12px] text-mute">Extract and split always use every match.</p>}
              </>
            ),
          },
        ]
      : []),
    ...(mode === 'test'
      ? [
          {
            id: 'result',
            title: 'Result',
            controls: 0,
            content: (
              <>
                <Readout label="Matches" value={reply?.kind === 'test' ? `${matches.length.toLocaleString()}${reply.result.truncated ? '+' : ''}` : '—'} />
                <Readout label="Groups" value={matches[0] ? matches[0].groups.length : '—'} />
              </>
            ),
          },
        ]
      : []),
  ]

  return (
    <TextTool
      toolId="regex"
      docName={state.name}
      fallbackName={mode === 'test' ? 'matches' : mode === 'extract' ? 'extracted' : 'parts'}
      extension={mode === 'test' ? 'json' : 'txt'}
      mime={mode === 'test' ? 'application/json' : 'text/plain'}
      inputView={input}
      inputLabel={mode === 'split' ? 'Split' : 'Pattern'}
      outputLabel={mode === 'test' ? 'Matches' : mode === 'extract' ? 'Extracted' : 'Parts'}
      outputMeta={
        reply?.kind === 'test'
          ? `${matches.length.toLocaleString()}${reply.result.truncated ? '+' : ''} ${matches.length === 1 ? 'match' : 'matches'}`
          : reply?.kind === 'list'
            ? `${list.length.toLocaleString()} ${mode === 'split' ? (list.length === 1 ? 'part' : 'parts') : list.length === 1 ? 'value' : 'values'}`
            : undefined
      }
      outputText={reply ? outputText : ''}
      error={error}
      output={
        mode === 'test' ? (
          reply?.kind === 'test' ? (
            <TestOutput text={state.text} matches={matches} truncated={reply.result.truncated} />
          ) : (
            <p className="m-0 px-4 py-3 text-[13px] text-mute">{state.pattern ? 'Matching…' : 'Enter a pattern.'}</p>
          )
        ) : (
          <NumberedList items={list} empty={reply ? 'No matches.' : 'Enter a pattern.'} />
        )
      }
      left={[modeSection]}
      right={right}
    />
  )
}

function toggleFlag(flags: string, f: RegexFlag, on: boolean): string {
  return cleanFlags(on ? flags + f : flags.replace(f, ''))
}

/** "/ pattern / flags" in one field, like a regex literal. */
function PatternField({
  state,
  flags,
  set,
  invalid,
  label,
}: {
  state: RegexState
  flags: string
  set: <K extends keyof RegexState>(k: K, v: RegexState[K]) => void
  invalid: boolean
  label: string
}) {
  const plain = state.mode === 'split' && state.literal
  return (
    <div
      className={clsx(
        'flex h-12 items-center rounded-float border bg-panel px-4 font-mono text-[15px] focus-within:border-mute/50',
        invalid ? 'border-del-ink/50' : 'border-line',
      )}
    >
      {!plain && <span className="text-mute select-none">/</span>}
      <input
        aria-label={label}
        aria-invalid={invalid || undefined}
        value={state.pattern}
        onChange={(e) => set('pattern', e.target.value)}
        placeholder={plain ? ', ' : String.raw`\d+`}
        spellCheck={false}
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        className="h-full min-w-0 flex-1 bg-transparent px-1 outline-none placeholder:text-mute"
      />
      {!plain && (
        <span className="text-mute select-none">
          /<span className="text-ink">{flags}</span>
        </span>
      )}
    </div>
  )
}

const TINTS = ['bg-[#d1fae5] text-[#065f46] dark:bg-[#064e3b] dark:text-[#a7f3d0]', 'bg-[#dbeafe] text-[#1e40af] dark:bg-[#1e3a8a] dark:text-[#bfdbfe]']

function TestOutput({ text, matches, truncated }: { text: string; matches: RegexMatch[]; truncated: boolean }) {
  const parts = useMemo(() => segments(text, matches), [text, matches])
  return (
    <>
      <pre className="m-0 px-4 py-3 font-mono text-[13px] leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere] select-text">
        {parts.map((p, i) =>
          p.match === undefined ? (
            <span key={i}>{p.text}</span>
          ) : p.text === '' ? (
            <span key={i} className="mx-px inline-block h-4 w-px translate-y-1 bg-add-ink" title={`Empty match ${p.match + 1}`} />
          ) : (
            <mark key={i} className={clsx('rounded-[4px]', TINTS[p.match % 2])} title={`Match ${p.match + 1}`}>
              {p.text}
            </mark>
          ),
        )}
      </pre>
      {matches.length > 0 && (
        <>
          <GroupHeading>
            Matches
            {(truncated || matches.length > LIST_LIMIT) && <span className="ml-2 font-normal text-mute">first {Math.min(matches.length, LIST_LIMIT)} shown</span>}
          </GroupHeading>
          <ol className="m-0 list-none p-0 text-[13px]">
            {matches.slice(0, LIST_LIMIT).map((m, i) => (
              <li key={i} className="flex flex-col gap-1 border-b border-line px-4 py-2 last:border-b-0">
                <div className="flex items-baseline gap-3">
                  <span className="w-8 shrink-0 text-right font-mono text-mute tabular-nums">{i + 1}</span>
                  <code className="min-w-0 flex-1 font-mono whitespace-pre-wrap [overflow-wrap:anywhere]">{m.text || <span className="text-mute">(empty)</span>}</code>
                  <span className="shrink-0 font-mono text-[12px] text-mute tabular-nums">
                    {m.index}–{m.end}
                  </span>
                </div>
                {m.groups.map((g) => (
                  <div key={g.index} className="flex items-baseline gap-3 pl-11 text-[12px]">
                    <span className="shrink-0 font-mono text-mute">{g.name ? `${g.name}` : `$${g.index}`}</span>
                    <code className="min-w-0 font-mono whitespace-pre-wrap [overflow-wrap:anywhere]">{g.value ?? <span className="text-mute">undefined</span>}</code>
                  </div>
                ))}
              </li>
            ))}
          </ol>
        </>
      )}
    </>
  )
}

/** Searchable common patterns and a syntax cheat sheet; "Try it" loads one into the tester. */
function Patterns({ state, onChange, modeSection }: { state: RegexState; onChange: (s: RegexState) => void; modeSection: ReturnType<typeof optionSection> }) {
  const found = searchPatterns(state.query)
  const categories = [...new Set(found.map((p) => p.category))]
  const use = (p: RegexPattern) => onChange({ ...state, mode: 'test', pattern: p.pattern, flags: p.flags, text: p.sample })
  return (
    <TextTool
      toolId="regex"
      docName={state.name}
      fallbackName="regex-patterns"
      extension="txt"
      outputLabel="Common patterns"
      outputMeta={`${found.length} of ${REGEX_PATTERNS.length}`}
      outputText={found.map((p) => `${p.name}\n/${p.pattern}/${p.flags}\n`).join('\n')}
      output={
        <div className="flex flex-col">
          <div className="sticky top-0 z-10 border-b border-line bg-panel p-3">
            <input
              type="search"
              aria-label="Search patterns"
              value={state.query}
              onChange={(e) => onChange({ ...state, query: e.target.value })}
              placeholder="Search: email, date, uuid"
              spellCheck={false}
              className={paneInput}
            />
          </div>
          {categories.map((c) => (
            <section key={c}>
              <GroupHeading>{c}</GroupHeading>
              {found
                .filter((p) => p.category === c)
                .map((p) => (
                  <article key={p.id} className="flex flex-col gap-1 border-b border-line px-4 py-3 last:border-b-0">
                    <div className="flex items-center gap-2">
                      <h4 className="m-0 flex-1 text-[13px] font-semibold">{p.name}</h4>
                      <Button variant="ghost" className="h-8 px-2 text-[12px]" onClick={() => use(p)}>
                        Try it
                      </Button>
                    </div>
                    <code className="font-mono text-[12px] [overflow-wrap:anywhere] select-all">
                      /{p.pattern}/{p.flags}
                    </code>
                    <p className="m-0 text-[12px] text-mute">{p.description}</p>
                  </article>
                ))}
            </section>
          ))}
          {!found.length && <p className="m-0 px-4 py-3 text-[13px] text-mute">No patterns match.</p>}
        </div>
      }
      left={[modeSection]}
      right={[
        {
          id: 'syntax',
          title: 'Syntax',
          controls: 0,
          content: (
            <div className="flex flex-col gap-4">
              {REGEX_SYNTAX.map((g) => (
                <dl key={g.title} className="m-0 flex flex-col gap-2 text-[12px]">
                  <h4 className="m-0 text-[12px] font-semibold">{g.title}</h4>
                  {g.entries.map((e) => (
                    <div key={e.token} className="flex flex-col">
                      <dt className="font-mono text-ink">{e.token}</dt>
                      <dd className="m-0 text-mute">{e.meaning}</dd>
                    </div>
                  ))}
                </dl>
              ))}
            </div>
          ),
        },
      ]}
    />
  )
}
