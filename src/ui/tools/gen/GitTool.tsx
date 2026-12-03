import { branchName, BRANCH_PREFIXES, commitCommand, commitHeader, commitMessage, commitWarnings, COMMIT_TYPE_INFO, COMMIT_TYPES } from '../../../core/gen/git.ts'
import { copyTextToClipboard } from '../../../core/export.ts'
import { BRANCH_SEPARATORS, GIT_MODES, type GitState } from '../../../core/types.ts'
import { Row, Segmented, Slider, TextInput, Toggle } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'
import { optionSection } from '../text/kit.tsx'
import { Field, FormPane, Notes, paneInput, paneTextarea } from './form.tsx'
import { ValueRows } from '../net/ValueRows.tsx'

const MODE_INFO = {
  commit: { name: 'Commit message', glyph: 'feat:' },
  branch: { name: 'Branch name', glyph: 'a/b' },
} as const

/** Conventional Commits messages and git branch names, with the commands to use them. */
export function GitTool({ state, onChange }: ToolProps<'git'>) {
  const set = <K extends keyof GitState>(k: K, v: GitState[K]) => onChange({ ...state, [k]: v })
  const mode = optionSection({
    id: 'mode',
    title: 'Make',
    value: state.mode,
    options: GIT_MODES.map((m) => ({ value: m, ...MODE_INFO[m] })),
    onChange: (v) => set('mode', v),
  })
  return state.mode === 'commit' ? <Commit state={state} set={set} mode={mode} /> : <Branch state={state} set={set} mode={mode} />
}

type Props = {
  state: GitState
  set: <K extends keyof GitState>(k: K, v: GitState[K]) => void
  mode: ReturnType<typeof optionSection>
}

function Commit({ state, set, mode }: Props) {
  const message = commitMessage(state)
  const command = commitCommand(message)
  const header = commitHeader(state)
  const warnings = commitWarnings(state)

  const form = (
    <FormPane>
      <Field label="Scope" htmlFor="git-scope" note="optional">
        <input id="git-scope" value={state.scope} onChange={(e) => set('scope', e.target.value)} placeholder="api, auth, ui" spellCheck={false} className={`${paneInput} font-mono`} />
      </Field>
      <Field label="Description" htmlFor="git-desc" note={`${header.length}/72`}>
        <input id="git-desc" value={state.description} onChange={(e) => set('description', e.target.value)} placeholder="add passkey sign-in" className={paneInput} />
      </Field>
      <Field label="Body" htmlFor="git-body" note="optional">
        <textarea id="git-body" value={state.body} onChange={(e) => set('body', e.target.value)} placeholder="What changed and why." className={paneTextarea} />
      </Field>
    </FormPane>
  )

  return (
    <TextTool
      toolId="git"
      docName={state.name}
      fallbackName="commit-message"
      extension="txt"
      inputView={form}
      inputLabel="Commit"
      inputMeta={state.type}
      outputLabel="Message"
      outputText={message}
      exports={[
        { id: 'message', label: 'Copy message', done: 'Message copied', disabled: !state.description.trim(), run: () => copyTextToClipboard(message) },
        { id: 'command', label: 'Copy git commit command', done: 'Command copied', disabled: !state.description.trim(), run: () => copyTextToClipboard(command) },
      ]}
      output={
        <>
          <pre className="m-0 px-4 py-3 font-mono text-[13px] leading-relaxed whitespace-pre-wrap select-text">{message}</pre>
          <Notes items={warnings} />
          <ValueRows rows={[{ label: 'Command', value: command }]} />
        </>
      }
      left={[
        mode,
        optionSection({
          id: 'type',
          title: 'Type',
          value: state.type,
          options: COMMIT_TYPES.map((t) => ({ value: t, name: COMMIT_TYPE_INFO[t], glyph: t })),
          onChange: (v) => set('type', v),
        }),
      ]}
      right={[
        {
          id: 'breaking',
          title: 'Breaking change',
          controls: 2,
          content: (
            <>
              <Toggle label="Breaking change (!)" checked={state.breaking} onChange={(v) => set('breaking', v)} />
              {state.breaking && (
                <Row label="What breaks" htmlFor="git-breaking">
                  <TextInput id="git-breaking" value={state.breakingNote} onChange={(v) => set('breakingNote', v)} placeholder="drops Node 18" />
                </Row>
              )}
            </>
          ),
        },
        {
          id: 'footer',
          title: 'Footer',
          controls: 1,
          content: (
            <>
              <textarea
                aria-label="Footer"
                value={state.footer}
                onChange={(e) => set('footer', e.target.value)}
                placeholder={'Closes #12\nCo-authored-by: Name <email>'}
                spellCheck={false}
                className="min-h-20 w-full resize-y rounded-control border border-line bg-sunken px-3 py-2 font-mono text-[12px] outline-none focus:border-mute/50 focus:bg-panel"
              />
              <p className="m-0 text-[12px] text-mute">One trailer per line, e.g. Closes #12 or Refs: ABC-1.</p>
            </>
          ),
        },
      ]}
    />
  )
}

function Branch({ state, set, mode }: Props) {
  const name = branchName(state)
  const rows = [
    { label: 'Branch', value: name },
    { label: 'Create', value: `git switch -c ${name}` },
    { label: 'Push', value: `git push -u origin ${name}` },
  ]
  const form = (
    <FormPane>
      <Field label="Ticket" htmlFor="git-ticket" note="optional">
        <input id="git-ticket" value={state.ticket} onChange={(e) => set('ticket', e.target.value)} placeholder="ABC-123" spellCheck={false} className={`${paneInput} font-mono`} />
      </Field>
      <Field label="Title" htmlFor="git-title">
        <input id="git-title" value={state.title} onChange={(e) => set('title', e.target.value)} placeholder="Add passkey sign-in" className={paneInput} />
      </Field>
    </FormPane>
  )
  return (
    <TextTool
      toolId="git"
      docName={state.name}
      fallbackName="branch"
      extension="txt"
      inputView={form}
      inputLabel="Branch"
      inputMeta={state.prefix === 'none' ? null : state.prefix}
      outputLabel="Name"
      outputMeta={`${name.length} chars`}
      outputText={name}
      exports={[
        { id: 'name', label: 'Copy branch name', done: 'Branch name copied', disabled: !name, run: () => copyTextToClipboard(name) },
        { id: 'switch', label: 'Copy git switch command', done: 'Command copied', disabled: !name, run: () => copyTextToClipboard(rows[1].value) },
      ]}
      output={<ValueRows rows={rows} />}
      left={[
        mode,
        optionSection({
          id: 'prefix',
          title: 'Prefix',
          value: state.prefix,
          options: BRANCH_PREFIXES.map((p) => ({ value: p, name: p === 'none' ? 'No prefix' : `${p}/`, glyph: p === 'none' ? '—' : p.slice(0, 4) })),
          onChange: (v) => set('prefix', v),
        }),
      ]}
      right={[
        {
          id: 'format',
          title: 'Format',
          controls: 3,
          content: (
            <>
              <Row label="Separator">
                <Segmented label="Separator" value={state.separator} options={BRANCH_SEPARATORS.map((s) => ({ value: s, label: s === '-' ? 'Dash -' : 'Underscore _' }))} onChange={(v) => set('separator', v)} />
              </Row>
              <Slider id="git-max" label="Max length" value={state.maxLength} min={20} max={120} step={1} onChange={(v) => set('maxLength', v)} />
              <Toggle label="Drop words like the, and, to" checked={state.dropStopWords} onChange={(v) => set('dropStopWords', v)} />
            </>
          ),
        },
      ]}
    />
  )
}
