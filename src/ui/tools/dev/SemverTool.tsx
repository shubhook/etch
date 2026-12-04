import clsx from 'clsx'
import { useMemo } from 'react'
import { bumps, checkRange, compareVersions, describeRange, parseVersion, sortVersions } from '../../../core/version/semver.ts'
import { SEMVER_MODES, type SemverState } from '../../../core/types.ts'
import { Toggle } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'
import { GroupHeading, rowsText, ValueRows, type ValueRow } from '../net/ValueRows.tsx'
import { optionSection } from '../text/kit.tsx'
import { Field, FormPane, Notes, paneInput } from '../gen/form.tsx'
import { attempt, FillTextarea, Help, NumberedList } from '../data/kit.tsx'

const MODE_INFO = {
  version: { name: 'Parse and bump', glyph: '1.2.3' },
  range: { name: 'Check a range', glyph: '^1.x' },
  sort: { name: 'Sort versions', glyph: '↑' },
} as const

const RANGES = [
  { value: '^1.2.3', name: 'Caret: minor and patch' },
  { value: '~1.2.3', name: 'Tilde: patch only' },
  { value: '1.x', name: 'X-range' },
  { value: '>=1.2.0 <2', name: 'Comparators' },
  { value: '1.2.0 - 1.4.5', name: 'Hyphen range' },
  { value: '^0.2.3', name: 'Caret below 1.0' },
  { value: '^1.0.0 || ^2.0.0', name: 'Either major' },
  { value: '*', name: 'Any version' },
]

/** Semantic versions: parse and bump, check a range against versions, sort a list. */
export function SemverTool({ state, onChange }: ToolProps<'semver'>) {
  const set = <K extends keyof SemverState>(k: K, v: SemverState[K]) => onChange({ ...state, [k]: v })
  const modeSection = optionSection({
    id: 'mode',
    title: 'Mode',
    value: state.mode,
    options: SEMVER_MODES.map((m) => ({ value: m, ...MODE_INFO[m] })),
    onChange: (v) => set('mode', v),
  })
  if (state.mode === 'range') return <RangeView state={state} set={set} modeSection={modeSection} />
  if (state.mode === 'sort') return <SortView state={state} set={set} modeSection={modeSection} />
  return <VersionView state={state} set={set} modeSection={modeSection} />
}

type ViewProps = {
  state: SemverState
  set: <K extends keyof SemverState>(k: K, v: SemverState[K]) => void
  modeSection: ReturnType<typeof optionSection>
}

const ORDER = { '-1': 'is lower than', '0': 'is equal to', '1': 'is higher than' } as const

function VersionView({ state, set, modeSection }: ViewProps) {
  const result = useMemo(
    () =>
      attempt(() => {
        const v = parseVersion(state.version)
        const rows: ValueRow[] = [
          { label: 'Version', value: v.version },
          { label: 'Major', value: String(v.major), noCopy: true },
          { label: 'Minor', value: String(v.minor), noCopy: true },
          { label: 'Patch', value: String(v.patch), noCopy: true },
          { label: 'Pre-release', value: v.prerelease.join('.') || 'none', noCopy: !v.prerelease.length },
          { label: 'Build', value: v.build.join('.') || 'none', noCopy: !v.build.length, hint: v.build.length ? 'ignored when comparing' : undefined },
          { label: 'Stability', value: v.major === 0 ? 'initial development (0.x)' : v.prerelease.length ? 'pre-release' : 'stable', noCopy: true },
        ]
        const next: ValueRow[] = bumps(v.version, state.preid).map((b) => ({ label: b.release, value: b.version }))
        let compare: ValueRow | null = null
        let compareError: string | null = null
        if (state.compareTo.trim()) {
          try {
            const c = compareVersions(v.version, state.compareTo)
            compare = {
              label: 'Compared',
              value: `${v.version} ${ORDER[String(c.order) as keyof typeof ORDER]} ${parseVersion(state.compareTo).version}`,
              noCopy: true,
              hint: c.difference ? `${c.difference} differs` : undefined,
            }
          } catch (err) {
            compareError = err instanceof Error ? err.message : String(err)
          }
        }
        return { rows, next, compare, compareError }
      }),
    [state.version, state.preid, state.compareTo],
  )
  const r = result.value

  const form = (
    <FormPane>
      <Field label="Version" htmlFor="semver-version">
        <input id="semver-version" value={state.version} onChange={(e) => set('version', e.target.value)} placeholder="1.4.2" spellCheck={false} autoComplete="off" className={`${paneInput} font-mono`} />
      </Field>
      <Field label="Compare with" htmlFor="semver-compare" note="optional">
        <input id="semver-compare" value={state.compareTo} onChange={(e) => set('compareTo', e.target.value)} placeholder="2.0.0" spellCheck={false} autoComplete="off" className={`${paneInput} font-mono`} />
      </Field>
      <Field label="Pre-release identifier" htmlFor="semver-preid" note="for pre* bumps">
        <input id="semver-preid" value={state.preid} onChange={(e) => set('preid', e.target.value)} placeholder="beta, rc, alpha" spellCheck={false} autoComplete="off" className={`${paneInput} font-mono`} />
      </Field>
      <Help>A leading v or = is accepted (v1.2.3). Build metadata after + never affects order.</Help>
    </FormPane>
  )

  return (
    <TextTool
      toolId="semver"
      docName={state.name}
      fallbackName="version"
      extension="txt"
      inputView={form}
      inputLabel="Version"
      outputLabel="Version"
      outputText={r ? [rowsText(r.rows), '', rowsText(r.next)].join('\n') : ''}
      error={result.error}
      output={
        r && (
          <>
            <ValueRows rows={r.compare ? [...r.rows, r.compare] : r.rows} />
            <Notes items={r.compareError ? [r.compareError] : []} />
            <GroupHeading>Next versions</GroupHeading>
            <ValueRows rows={r.next} />
          </>
        )
      }
      left={[modeSection]}
    />
  )
}

function RangeView({ state, set, modeSection }: ViewProps) {
  const result = useMemo(
    () => attempt(() => checkRange(state.range, state.versions.split('\n').filter((l) => l.trim()), state.includePrerelease)),
    [state.range, state.versions, state.includePrerelease],
  )
  const r = result.value
  const matching = r?.results.filter((x) => x.satisfies) ?? []

  const form = (
    <FormPane>
      <Field label="Range" htmlFor="semver-range">
        <input id="semver-range" value={state.range} onChange={(e) => set('range', e.target.value)} placeholder="^1.2.0" spellCheck={false} autoComplete="off" className={`${paneInput} font-mono`} />
      </Field>
      <Field label="Versions to test" htmlFor="semver-list" note="one per line">
        <FillTextarea label="Versions to test" value={state.versions} onChange={(v) => set('versions', v)} placeholder={'1.0.0\n1.2.3\n2.0.0'} />
      </Field>
    </FormPane>
  )

  return (
    <TextTool
      toolId="semver"
      docName={state.name}
      fallbackName="range"
      extension="txt"
      inputView={form}
      inputLabel="Range"
      outputLabel="Range"
      outputMeta={r ? `${matching.length} of ${r.results.length} match` : undefined}
      outputText={matching.map((x) => x.input).join('\n')}
      error={result.error}
      output={
        r && (
          <>
            <ValueRows
              rows={[
                { label: 'Means', value: describeRange(r.sets).join(', or '), noCopy: true },
                { label: 'Comparators', value: r.normalized.replace(/\|\|/g, ' || ') },
                { label: 'Highest match', value: r.max ?? 'none', noCopy: !r.max },
                { label: 'Lowest match', value: r.min ?? 'none', noCopy: !r.min },
              ]}
            />
            <GroupHeading>Versions</GroupHeading>
            <ul className="m-0 list-none p-0 font-mono text-[13px]">
              {r.results.map((x, i) => (
                <li key={i} className="flex items-center gap-3 border-b border-line px-4 py-2 last:border-b-0">
                  <span className={clsx('w-4 shrink-0 text-center', x.satisfies ? 'text-add-ink' : 'text-mute')} aria-label={x.satisfies ? 'matches' : 'does not match'}>
                    {x.satisfies ? '✓' : '·'}
                  </span>
                  <span className={clsx('min-w-0 flex-1 [overflow-wrap:anywhere]', !x.satisfies && 'text-mute')}>{x.input}</span>
                  {!x.version && <span className="font-sans text-[12px] text-del-ink">not a version</span>}
                </li>
              ))}
            </ul>
          </>
        )
      }
      left={[
        modeSection,
        {
          id: 'examples',
          title: 'Range examples',
          controls: 1,
          content: (
            <div className="-mx-2 flex flex-col">
              {RANGES.map((x) => (
                <button
                  key={x.value}
                  type="button"
                  onClick={() => set('range', x.value)}
                  className={clsx(
                    'flex h-8 items-center gap-3 rounded-float px-2 text-left text-[13px] font-medium',
                    state.range === x.value ? 'bg-sunken text-ink' : 'text-mute hover:bg-sunken/60 hover:text-ink',
                  )}
                >
                  <span className="min-w-0 flex-1 truncate">{x.name}</span>
                  <span className="shrink-0 font-mono text-[12px]">{x.value}</span>
                </button>
              ))}
            </div>
          ),
        },
      ]}
      right={[
        {
          id: 'options',
          title: 'Options',
          controls: 1,
          content: (
            <>
              <Toggle label="Include pre-releases" checked={state.includePrerelease} onChange={(v) => set('includePrerelease', v)} />
              <Help>By default a pre-release only matches a range that names a pre-release of the same major.minor.patch, as in npm.</Help>
            </>
          ),
        },
      ]}
    />
  )
}

function SortView({ state, set, modeSection }: ViewProps) {
  const { sorted, invalid } = useMemo(() => sortVersions(state.versions.split('\n'), state.descending), [state.versions, state.descending])
  return (
    <TextTool
      toolId="semver"
      docName={state.name}
      fallbackName="versions"
      extension="txt"
      input={state.versions}
      onInput={(v) => set('versions', v)}
      inputLabel="Versions"
      inputPlaceholder={'One version per line\n1.10.0\n1.2.0\n1.2.0-rc.1'}
      outputLabel="Sorted"
      outputMeta={sorted.length ? `${sorted.length} ${sorted.length === 1 ? 'version' : 'versions'}` : undefined}
      outputText={sorted.join('\n')}
      onUseOutput={() => set('versions', [...sorted, ...invalid].join('\n'))}
      output={
        <>
          <NumberedList items={sorted} />
          <Notes items={invalid.length ? [`Not valid versions, left out: ${invalid.join(', ')}`] : []} />
        </>
      }
      left={[modeSection]}
      right={[
        {
          id: 'options',
          title: 'Order',
          controls: 1,
          content: <Toggle label="Newest first" checked={state.descending} onChange={(v) => set('descending', v)} />,
        },
      ]}
    />
  )
}
