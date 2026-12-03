import { useMemo } from 'react'
import { CODEC_NAMES, decode, encode, type Codec } from '../../../core/text/encode.ts'
import { CODEC_IDS, DIRECTIONS } from '../../../core/types.ts'
import { Row, Segmented } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'
import { optionSection } from './kit.tsx'

const CODEC_GLYPHS: Record<Codec, string> = {
  base64: 'B64', base64url: 'B64u', url: '%20', 'url-full': '://', html: '&lt;', hex: '0x', binary: '01', octal: '0o',
  decimal: '65', unicode: '\\u', base32: 'B32', rot13: 'R13', morse: '·−',
}

/** Encode or decode text in one of thirteen formats; "Use as input" flips direction to check a round trip. */
export function EncodeTool({ state, onChange }: ToolProps<'encode'>) {
  const set = <K extends keyof typeof state>(k: K, v: (typeof state)[K]) => onChange({ ...state, [k]: v })
  const result = useMemo(() => {
    if (!state.input) return { text: '', error: null }
    try {
      return { text: state.direction === 'encode' ? encode(state.codec, state.input) : decode(state.codec, state.input), error: null }
    } catch (err) {
      return { text: '', error: { message: err instanceof Error ? err.message : String(err) } }
    }
  }, [state.input, state.codec, state.direction])
  const encoding = state.direction === 'encode'

  return (
    <TextTool
      toolId="encode"
      docName={state.name}
      fallbackName={`${state.codec}-${state.direction}d`}
      extension="txt"
      input={state.input}
      onInput={(v) => set('input', v)}
      inputLabel={encoding ? 'Text' : CODEC_NAMES[state.codec]}
      inputPlaceholder={encoding ? 'Text to encode' : `${CODEC_NAMES[state.codec]} to decode`}
      outputLabel={encoding ? CODEC_NAMES[state.codec] : 'Text'}
      outputText={result.text}
      error={result.error}
      // Feeding the output back flips direction, so encode -> decode checks the round trip.
      onUseOutput={() => onChange({ ...state, input: result.text, direction: encoding ? 'decode' : 'encode' })}
      left={[
        optionSection({
          id: 'format',
          title: 'Format',
          value: state.codec,
          options: CODEC_IDS.map((c) => ({ value: c, name: CODEC_NAMES[c], glyph: CODEC_GLYPHS[c] })),
          onChange: (v) => set('codec', v),
        }),
      ]}
      right={[
        {
          id: 'direction',
          title: 'Direction',
          controls: 1,
          content: (
            <Row label="Mode">
              <Segmented
                label="Direction"
                value={state.direction}
                options={DIRECTIONS.map((d) => ({ value: d, label: d === 'encode' ? 'Encode' : 'Decode' }))}
                onChange={(v) => set('direction', v)}
              />
            </Row>
          ),
        },
      ]}
    />
  )
}
