import clsx from 'clsx'
import { useEffect, useRef, useState } from 'react'
import { checksumMatches, encodeDigest, HASH_ALGORITHMS, hashAll, type HashAlgorithm } from '../../../core/crypto/hash.ts'
import { DIGEST_ENCODINGS, HASH_SOURCES } from '../../../core/types.ts'
import { Button, Row, Segmented, TextInput, Toggle } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'
import { optionSection } from '../text/kit.tsx'
import { CopyButton } from './CopyButton.tsx'

type Digests = Record<HashAlgorithm, Uint8Array> | null

/**
 * SHA-1/256/384/512 of text or a file, all at once, optionally as HMAC.
 * A pasted checksum is compared against every algorithm. The text and the
 * HMAC key are never saved (see the registry's `transient`).
 */
export function HashTool({ state, onChange }: ToolProps<'hash'>) {
  const set = <K extends keyof typeof state>(k: K, v: (typeof state)[K]) => onChange({ ...state, [k]: v })
  const [file, setFile] = useState<File | null>(null)
  const [digests, setDigests] = useState<Digests>(null)
  const [error, setError] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const data = state.source === 'file' ? file : state.input
  useEffect(() => {
    let cancelled = false
    if (data === null) return
    const run = async () => {
      try {
        const bytes = typeof data === 'string' ? data : new Uint8Array(await data.arrayBuffer())
        const result = await hashAll(bytes, state.useHmac ? state.hmacKey : undefined)
        if (!cancelled) {
          setDigests(result)
          setError(null)
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err))
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [data, state.useHmac, state.hmacKey])

  const shown = data === null ? null : digests
  const fmt = (b: Uint8Array) => encodeDigest(b, state.encoding, state.uppercase)
  const lines = shown ? HASH_ALGORITHMS.map((a) => `${a}  ${fmt(shown[a])}`) : []
  // sha256sum-style lines when hashing a file.
  const outputText = shown ? (file && state.source === 'file' ? HASH_ALGORITHMS.map((a) => `${fmt(shown[a])}  ${file.name}  (${a})`) : lines).join('\n') : ''
  const match = shown && state.expected.trim() ? HASH_ALGORITHMS.find((a) => checksumMatches(state.expected, shown[a])) : undefined

  const dropView = (
    <div
      className="flex min-h-64 flex-1 flex-col items-center justify-center gap-3 bg-sunken p-6 text-center text-[13px] text-mute"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault()
        const f = e.dataTransfer.files[0]
        if (f) setFile(f)
      }}
    >
      {file ? (
        <>
          <span className="max-w-full truncate font-mono text-ink">{file.name}</span>
          <span>{file.size.toLocaleString()} bytes</span>
        </>
      ) : (
        <span>Drop a file here. It is read in your browser and never uploaded.</span>
      )}
      <Button onClick={() => fileInput.current?.click()}>{file ? 'Choose another' : 'Choose file'}</Button>
      <input
        ref={fileInput}
        type="file"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.[0]) setFile(e.target.files[0])
          e.target.value = ''
        }}
      />
    </div>
  )

  return (
    <TextTool
      toolId="hash"
      docName={state.name}
      fallbackName={file && state.source === 'file' ? `${file.name}.checksums` : 'hashes'}
      extension="txt"
      input={state.source === 'text' ? state.input : undefined}
      onInput={state.source === 'text' ? (v) => set('input', v) : undefined}
      inputView={state.source === 'file' ? dropView : undefined}
      inputLabel={state.source === 'file' ? 'File' : 'Text'}
      inputMeta={state.source === 'file' ? (file ? `${file.size.toLocaleString()} bytes` : null) : undefined}
      inputPlaceholder="Text to hash"
      outputLabel={state.useHmac ? 'HMAC' : 'Digests'}
      outputMeta={match ? `Matches ${match}` : state.expected.trim() && shown ? 'No match' : null}
      outputText={outputText}
      error={error ? { message: error } : null}
      output={
        <div className="flex flex-col">
          {HASH_ALGORITHMS.map((a) => (
            <div key={a} className={clsx('border-b border-line px-4 py-2 last:border-b-0', match === a && 'bg-add-bg/60')}>
              <div className="flex h-control items-center gap-2">
                <span className="flex-1 text-[12px] font-semibold">
                  {a}
                  {match === a && <span className="ml-2 font-normal text-add-ink">matches</span>}
                </span>
                {shown && <CopyButton text={fmt(shown[a])} what={a} />}
              </div>
              <code className="block font-mono text-[12px] leading-relaxed break-all text-ink">
                {shown ? fmt(shown[a]) : <span className="text-mute">{state.source === 'file' ? 'Choose a file' : '…'}</span>}
              </code>
            </div>
          ))}
        </div>
      }
      left={[
        optionSection({
          id: 'source',
          title: 'Input',
          value: state.source,
          options: HASH_SOURCES.map((s) => ({ value: s, name: s === 'text' ? 'Text' : 'File', glyph: s === 'text' ? 'TEXT' : 'FILE' })),
          onChange: (v) => set('source', v),
        }),
      ]}
      right={[
        {
          id: 'output',
          title: 'Output',
          controls: 2,
          content: (
            <>
              <Row label="Encoding">
                <Segmented
                  label="Encoding"
                  value={state.encoding}
                  options={DIGEST_ENCODINGS.map((e) => ({ value: e, label: e === 'hex' ? 'Hex' : 'Base64' }))}
                  onChange={(v) => set('encoding', v)}
                />
              </Row>
              {state.encoding === 'hex' && <Toggle label="Uppercase" checked={state.uppercase} onChange={(v) => set('uppercase', v)} />}
            </>
          ),
        },
        {
          id: 'hmac',
          title: 'HMAC',
          controls: 2,
          content: (
            <>
              <Toggle label="Use a secret key (HMAC)" checked={state.useHmac} onChange={(v) => set('useHmac', v)} />
              {state.useHmac && (
                <Row label="Key" htmlFor="hash-key">
                  <TextInput id="hash-key" value={state.hmacKey} onChange={(v) => set('hmacKey', v)} placeholder="secret" mono />
                </Row>
              )}
            </>
          ),
        },
        {
          id: 'verify',
          title: 'Verify',
          controls: 1,
          content: (
            <>
              <Row label="Expected" htmlFor="hash-expected">
                <TextInput id="hash-expected" value={state.expected} onChange={(v) => set('expected', v)} placeholder="Paste a checksum" mono />
              </Row>
              {state.expected.trim() && shown && (
                <p className={clsx('m-0 text-[12px]', match ? 'text-add-ink' : 'text-del-ink')}>
                  {match ? `Matches the ${match} digest.` : 'Does not match any digest.'}
                </p>
              )}
            </>
          ),
        },
      ]}
    />
  )
}
