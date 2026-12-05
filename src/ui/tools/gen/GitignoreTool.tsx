import clsx from 'clsx'
import { motion } from 'motion/react'
import { useMemo, useState } from 'react'
import { buildGitignore, GITIGNORE_TEMPLATES } from '../../../core/gen/gitignore.ts'
import { copyTextToClipboard, downloadText } from '../../../core/export.ts'
import { SwatchList } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import { TAP, TAP_TRANSITION } from '../../motion.ts'
import type { ToolProps } from '../types.ts'
import { Glyph } from '../text/kit.tsx'
import { Field, FormPane, paneInput, paneTextarea } from './form.tsx'

const STACKS = [
  { id: 'web', name: 'Web app (Vite)', templates: ['node', 'vite', 'macos', 'windows', 'vscode'] },
  { id: 'next', name: 'Next.js', templates: ['node', 'next', 'macos', 'windows', 'vscode'] },
  { id: 'python', name: 'Python', templates: ['python', 'macos', 'windows', 'vscode', 'jetbrains'] },
  { id: 'go', name: 'Go service', templates: ['go', 'docker', 'macos', 'linux', 'vscode'] },
  { id: 'rust', name: 'Rust', templates: ['rust', 'macos', 'linux', 'vscode'] },
  { id: 'ios', name: 'iOS app', templates: ['swift', 'macos'] },
  { id: 'android', name: 'Android app', templates: ['kotlin', 'java', 'macos', 'windows', 'jetbrains'] },
  { id: 'infra', name: 'Terraform', templates: ['terraform', 'macos', 'linux', 'vscode'] },
]

const GROUPS = ['Languages', 'Frameworks & tools', 'Operating systems', 'Editors'] as const

/** Pick languages, tools, systems and editors; get one .gitignore with no repeated patterns. */
export function GitignoreTool({ state, onChange }: ToolProps<'gitignore'>) {
  const [query, setQuery] = useState('')
  const output = useMemo(() => buildGitignore(state.templates, state.extra), [state.templates, state.extra])
  const toggle = (id: string) =>
    onChange({ ...state, templates: state.templates.includes(id) ? state.templates.filter((t) => t !== id) : [...state.templates, id] })
  const stack = STACKS.find((s) => [...s.templates].sort().join() === [...state.templates].sort().join())?.id ?? ''
  const q = query.trim().toLowerCase()

  const picker = (
    <FormPane>
      <input aria-label="Filter templates" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter: node, python, macos…" className={paneInput} />
      {GROUPS.map((group) => {
        const items = GITIGNORE_TEMPLATES.filter((t) => t.group === group && (!q || t.name.toLowerCase().includes(q) || t.id.includes(q)))
        if (!items.length) return null
        return (
          <div key={group} className="flex flex-col gap-2">
            <h3 className="m-0 text-[12px] font-medium text-mute">{group}</h3>
            <div className="flex flex-wrap gap-2">
              {items.map((t) => {
                const on = state.templates.includes(t.id)
                return (
                  <motion.button
                    key={t.id}
                    whileTap={TAP}
                    transition={TAP_TRANSITION}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(t.id)}
                    className={clsx(
                      'hit h-control rounded-control border px-3 text-[13px] transition-colors duration-150 ease-out',
                      on ? 'raised-primary border-transparent bg-primary text-on-primary' : 'border-line bg-panel text-mute hover:text-ink',
                    )}
                  >
                    {t.name}
                  </motion.button>
                )
              })}
            </div>
          </div>
        )
      })}
      <Field label="Your own patterns" htmlFor="gitignore-extra" note="added last">
        <textarea
          id="gitignore-extra"
          value={state.extra}
          onChange={(e) => onChange({ ...state, extra: e.target.value })}
          placeholder={'secrets/\n*.local.json'}
          spellCheck={false}
          className={`${paneTextarea} font-mono`}
        />
      </Field>
    </FormPane>
  )

  return (
    <TextTool
      toolId="gitignore"
      docName={state.name}
      fallbackName="gitignore"
      extension="gitignore"
      inputView={picker}
      inputLabel="Templates"
      inputMeta={`${state.templates.length} picked`}
      outputLabel=".gitignore"
      outputText={output}
      exports={[
        { id: 'copy', label: 'Copy .gitignore', done: 'Copied .gitignore', disabled: !output, run: () => copyTextToClipboard(output) },
        // Browsers rename files that start with a dot, and add .txt to text/plain;
        // "gitignore" as raw bytes downloads with exactly that name.
        { id: 'download', label: 'Download gitignore', done: 'Downloaded gitignore (rename it to .gitignore)', disabled: !output, run: () => downloadText(output, 'gitignore', 'application/octet-stream') },
      ]}
      left={[
        {
          id: 'stacks',
          title: 'Stacks',
          controls: 1,
          content: (
            <SwatchList
              label="Stacks"
              value={stack}
              onChange={(id) => onChange({ ...state, templates: STACKS.find((s) => s.id === id)!.templates })}
              options={STACKS.map((s) => ({ value: s.id, name: s.name, swatch: <Glyph text={String(s.templates.length)} /> }))}
            />
          ),
        },
      ]}
    />
  )
}
