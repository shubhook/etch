import clsx from 'clsx'
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'

type Kind = 'ok' | 'error'
type ToastFn = (message: string, kind?: Kind) => void

const ToastContext = createContext<ToastFn>(() => {})

export function useToast(): ToastFn {
  return useContext(ToastContext)
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ message: string; kind: Kind; key: number } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const show = useCallback<ToastFn>((message, kind = 'ok') => {
    clearTimeout(timer.current)
    setToast({ message, kind, key: Date.now() })
    timer.current = setTimeout(() => setToast(null), kind === 'error' ? 4000 : 1800)
  }, [])

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-16 z-50 flex justify-center">
        {toast && (
          <div
            key={toast.key}
            className={clsx(
              'rounded-[4px] border px-3 py-2 text-[13px] shadow-[var(--shadow-hard)]',
              toast.kind === 'error'
                ? 'border-del-ink bg-del-bg text-del-ink'
                : 'border-line bg-panel text-ink',
            )}
          >
            {toast.message}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  )
}
