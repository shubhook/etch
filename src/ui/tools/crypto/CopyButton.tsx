import { toast } from 'sonner'
import { copyTextToClipboard } from '../../../core/export.ts'
import { Button } from '../../components/controls.tsx'

/** Small "Copy" button for one value inside an output view, with a success toast. */
export function CopyButton({ text, label = 'Copy', what }: { text: string; label?: string; what: string }) {
  return (
    <Button
      variant="ghost"
      className="h-8 shrink-0 px-2 text-[12px]"
      onClick={() =>
        copyTextToClipboard(text).then(
          () => toast.success(`${what} copied`),
          (err: unknown) => toast.error(err instanceof Error ? err.message : String(err)),
        )
      }
    >
      {label}
    </Button>
  )
}
