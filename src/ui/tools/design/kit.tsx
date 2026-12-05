import type { ReactNode } from 'react'
import { CopyButton } from '../crypto/CopyButton.tsx'

/** A titled code block inside an output pane, with its own Copy. */
export function CodeSection({ title, code, what = 'Code' }: { title: ReactNode; code: string; what?: string }) {
  return (
    <section className="border-t border-line first:border-t-0">
      <div className="flex h-bar items-center gap-2 bg-sunken/60 pr-0.5 pl-4">
        <h3 className="m-0 flex-1 text-[12px] font-semibold">{title}</h3>
        <CopyButton text={code} what={what} />
      </div>
      <pre className="m-0 overflow-x-auto px-4 py-3 font-mono text-[12px] leading-relaxed select-text">{code}</pre>
    </section>
  )
}

/** A heading for a preview area, matching CodeSection. */
export function PreviewHeading({ children, meta }: { children: ReactNode; meta?: ReactNode }) {
  return (
    <div className="flex h-bar items-center gap-2 border-b border-line bg-sunken/60 px-4">
      <h3 className="m-0 text-[12px] font-semibold">{children}</h3>
      {meta && <span className="truncate text-[12px] text-mute">{meta}</span>}
    </div>
  )
}

/** Rounds for display: 1.2000001 → "1.2". */
export const n = (v: number, d = 2) => String(Math.round(v * 10 ** d) / 10 ** d)
