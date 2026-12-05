import { useEffect, useState } from 'react'
import { copyTextToClipboard, downloadText } from '../../../core/export.ts'
import { generateKeyPair, generateSecret, type GeneratedKeyPair } from '../../../core/crypto/keys.ts'
import { exportBaseName, KEY_KINDS, SECRET_ENCODINGS, type KeysState } from '../../../core/types.ts'
import { Button, Row, Segmented, TextInput } from '../../components/controls.tsx'
import type { ExportAction } from '../../components/ExportMenu.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'
import { optionSection, Stat } from '../text/kit.tsx'
import { CopyButton } from './CopyButton.tsx'

const KIND_INFO = {
  secret: { name: 'Secret key', glyph: '01' },
  ed25519: { name: 'Ed25519', glyph: 'Ed' },
  'ecdsa-p256': { name: 'ECDSA P-256', glyph: 'P256' },
  'ecdsa-p384': { name: 'ECDSA P-384', glyph: 'P384' },
  rsa: { name: 'RSA', glyph: 'RSA' },
} as const
/** Default OpenSSH file names. */
const SSH_FILE = { ed25519: 'id_ed25519', 'ecdsa-p256': 'id_ecdsa', 'ecdsa-p384': 'id_ecdsa', rsa: 'id_rsa' } as const

type Result = { kind: 'secret'; secret: string } | { kind: 'pair'; pair: GeneratedKeyPair }

/**
 * Key pairs (Ed25519, ECDSA, RSA) and secret keys, generated in the browser.
 * Only the settings are saved: generated keys live in memory and disappear
 * when you leave the tool.
 */
export function KeysTool({ state, onChange }: ToolProps<'keys'>) {
  const set = <K extends keyof KeysState>(k: K, v: KeysState[K]) => onChange({ ...state, [k]: v })
  const [result, setResult] = useState<Result | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [round, setRound] = useState(0)
  // The comment is baked into the key files; wait for typing to pause before regenerating.
  const [comment, setComment] = useState(state.comment)
  useEffect(() => {
    const t = setTimeout(() => setComment(state.comment.trim()), 400)
    return () => clearTimeout(t)
  }, [state.comment])

  useEffect(() => {
    let cancelled = false
    const run = async () => {
      setBusy(true)
      try {
        const next: Result =
          state.type === 'secret'
            ? { kind: 'secret', secret: generateSecret(state.secretBits, state.secretEncoding) }
            : { kind: 'pair', pair: await generateKeyPair(state.type, { rsaBits: state.rsaBits, comment }) }
        if (!cancelled) {
          setResult(next)
          setError(null)
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err))
      } finally {
        if (!cancelled) setBusy(false)
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [state.type, state.rsaBits, state.secretBits, state.secretEncoding, comment, round])

  const pair = result?.kind === 'pair' ? result.pair : null
  const base = exportBaseName(state.name, state.type === 'secret' ? 'secret' : SSH_FILE[state.type])
  const exports: ExportAction[] = pair
    ? [
        { id: 'copy-ssh', label: 'Copy SSH public key', done: 'SSH public key copied', run: () => copyTextToClipboard(pair.sshPublic) },
        { id: 'dl-ssh-pub', label: `Download ${base}.pub`, done: `Downloaded ${base}.pub`, run: () => downloadText(pair.sshPublic + '\n', `${base}.pub`) },
        {
          id: 'dl-ssh-priv',
          label: `Download ${base} (private)`,
          done: `Downloaded ${base}`,
          // octet-stream: browsers append .txt to extensionless text/plain downloads.
          run: () => downloadText(pair.sshPrivate ?? pair.privatePem, base, 'application/octet-stream'),
        },
        { id: 'dl-pem-pub', label: 'Download public.pem', done: 'Downloaded public.pem', run: () => downloadText(pair.publicPem, `${base}.public.pem`, 'application/x-pem-file') },
        { id: 'dl-pem-priv', label: 'Download private.pem', done: 'Downloaded private.pem', run: () => downloadText(pair.privatePem, `${base}.private.pem`, 'application/x-pem-file') },
      ]
    : result?.kind === 'secret'
      ? [
          { id: 'copy', label: 'Copy secret', done: 'Secret copied', run: () => copyTextToClipboard(result.secret) },
          { id: 'dl', label: 'Download .txt', done: `Downloaded ${base}.txt`, run: () => downloadText(result.secret + '\n', `${base}.txt`) },
        ]
      : []

  const blocks: { title: string; text: string; note?: string }[] = pair
    ? [
        { title: 'SSH public key', text: pair.sshPublic, note: 'Paste into authorized_keys or your Git host.' },
        pair.sshPrivate
          ? { title: 'SSH private key (OpenSSH)', text: pair.sshPrivate, note: `Save as ~/.ssh/${SSH_FILE[pair.type]} with chmod 600.` }
          : { title: 'Private key (PKCS#8 PEM)', text: pair.privatePem, note: 'OpenSSH reads this format too.' },
        { title: 'Public key (SPKI PEM)', text: pair.publicPem },
        ...(pair.sshPrivate ? [{ title: 'Private key (PKCS#8 PEM)', text: pair.privatePem }] : []),
      ]
    : result?.kind === 'secret'
      ? [{ title: `${state.secretBits}-bit secret`, text: result.secret }]
      : []

  return (
    <TextTool
      toolId="keys"
      docName={state.name}
      fallbackName="key"
      extension="txt"
      outputLabel={KIND_INFO[state.type].name}
      outputMeta={busy ? 'Generating…' : pair ? pair.fingerprint : null}
      outputText={blocks[0]?.text ?? ''}
      error={error ? { message: error } : null}
      exports={exports}
      output={
        <div className="flex flex-col">
          {blocks.map((b) => (
            <div key={b.title} className="border-b border-line px-4 py-3 last:border-b-0">
              <div className="flex items-center gap-2">
                <h3 className="m-0 flex-1 text-[12px] font-semibold">{b.title}</h3>
                <CopyButton text={b.text} what={b.title} />
              </div>
              <pre className="m-0 mt-1 overflow-x-auto font-mono text-[12px] leading-relaxed whitespace-pre-wrap break-all select-all">{b.text}</pre>
              {b.note && <p className="m-0 mt-1 text-[12px] text-mute">{b.note}</p>}
            </div>
          ))}
        </div>
      }
      left={[
        optionSection({
          id: 'type',
          title: 'Key type',
          value: state.type,
          options: KEY_KINDS.map((k) => ({ value: k, ...KIND_INFO[k] })),
          onChange: (v) => set('type', v),
        }),
      ]}
      right={[
        {
          id: 'options',
          title: 'Options',
          controls: 3,
          content:
            state.type === 'secret' ? (
              <>
                <Row label="Size">
                  <Segmented
                    label="Size"
                    value={String(state.secretBits)}
                    options={[128, 256, 512].map((b) => ({ value: String(b), label: `${b}` }))}
                    onChange={(v) => set('secretBits', Number(v))}
                  />
                </Row>
                <Row label="Encoding">
                  <Segmented
                    label="Encoding"
                    value={state.secretEncoding}
                    options={SECRET_ENCODINGS.map((e) => ({ value: e, label: e === 'hex' ? 'Hex' : e === 'base64' ? 'B64' : 'B64url' }))}
                    onChange={(v) => set('secretEncoding', v)}
                  />
                </Row>
              </>
            ) : (
              <>
                {state.type === 'rsa' && (
                  <Row label="Size">
                    <Segmented
                      label="RSA size"
                      value={String(state.rsaBits)}
                      options={[2048, 3072, 4096].map((b) => ({ value: String(b), label: String(b) }))}
                      onChange={(v) => set('rsaBits', Number(v))}
                    />
                  </Row>
                )}
                <Row label="Comment" htmlFor="keys-comment">
                  <TextInput id="keys-comment" value={state.comment} onChange={(v) => set('comment', v)} placeholder="you@laptop" />
                </Row>
              </>
            ),
        },
        {
          id: 'generate',
          title: 'Generate',
          controls: 1,
          content: (
            <>
              <Button variant="primary" disabled={busy} onClick={() => setRound((r) => r + 1)}>
                {busy ? 'Generating…' : 'New key'}
              </Button>
              {pair && <Stat label="Fingerprint" value={<span className="text-[12px]">{pair.fingerprint.slice(0, 22)}…</span>} />}
              <p className="m-0 text-[12px] text-mute">Keys are made in this browser and never saved or sent anywhere.</p>
            </>
          ),
        },
      ]}
    />
  )
}
