// Loading placeholders for the tools that load a web page on the server
// (Webpage shot, Video studio): grey blocks shaped like what is coming, with
// the shared shimmer (.skeleton in index.css). Never loading text.

import clsx from 'clsx'

/** Text line widths for the three comment-like blocks, in %. */
const BLOCKS = [
  [92, 78],
  [96, 88, 54],
  [84, 62],
] as const

/** A browser window with a page in it: address bar, a title, then three cards. */
export function PageSkeleton({ className }: { className?: string }) {
  return (
    <div aria-busy="true" aria-label="Loading the page" className={clsx('mx-auto w-full max-w-[880px]', className)}>
      <div aria-hidden="true" className="overflow-hidden rounded-frame bg-panel shadow-frame">
        <div className="flex h-control items-center gap-2 border-b border-line px-4">
          {[0, 1, 2].map((i) => (
            <span key={i} className="skeleton size-3 rounded-full" />
          ))}
          <span className="skeleton mx-auto h-5 w-2/5 rounded-full" />
        </div>
        <div className="flex flex-col gap-5 p-6 min-[960px]:p-8">
          <span className="skeleton h-6 w-1/2 rounded-full" />
          <span className="skeleton -mt-2 h-3 w-1/4 rounded-full" />
          {BLOCKS.map((lines, i) => (
            <div key={i} className="flex gap-3">
              <span className="skeleton size-8 shrink-0 rounded-full" />
              <div className="flex min-w-0 flex-1 flex-col gap-3 rounded-control border border-line p-4">
                <span className="skeleton h-3 w-1/3 rounded-full" />
                {lines.map((w, j) => (
                  <span key={j} className="skeleton h-3 rounded-full" style={{ width: `${w}%` }} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

/** One captured block on its way: a card with a header line and a few lines of text. */
export function BlockSkeleton({ className }: { className?: string }) {
  return (
    <div aria-busy="true" aria-label="Capturing the block" className={clsx('w-full max-w-[480px]', className)}>
      <div aria-hidden="true" className="flex flex-col gap-3 rounded-frame bg-panel p-5 shadow-frame">
        <div className="flex items-center gap-2">
          <span className="skeleton size-6 rounded-full" />
          <span className="skeleton h-3 w-1/3 rounded-full" />
        </div>
        {[94, 86, 58].map((w) => (
          <span key={w} className="skeleton h-3 rounded-full" style={{ width: `${w}%` }} />
        ))}
      </div>
    </div>
  )
}
