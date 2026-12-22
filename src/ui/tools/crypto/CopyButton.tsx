import { toast } from 'sonner'
import { copyTextToClipboard } from '../../../core/export.ts'
import { IconButton } from '../../components/controls.tsx'
import { Icon } from '../../components/icons.tsx'

/** Copies one value inside an output view, with a success toast. */
export function CopyButton({ text, what }: { text: string; what: string }) {
  return (
    <IconButton
      label={`Copy ${what}`}
      className="text-faint"
      onClick={() =>
        copyTextToClipboard(text).then(
          () => toast.success(`${what} copied`),
          (err: unknown) => toast.error(err instanceof Error ? err.message : String(err)),
        )
      }
    >
      <Icon name="copy" />
    </IconButton>
  )
}
