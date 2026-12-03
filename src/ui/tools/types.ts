import type { ToolId, ToolStateMap } from '../../core/types.ts'

export interface ToolProps<T extends ToolId> {
  state: ToolStateMap[T]
  onChange: (state: ToolStateMap[T]) => void
  /** Binary payload outside the state (the screenshot image). Only tools that use it read these. */
  asset?: Blob | null
  onAssetChange?: (asset: Blob | null) => void
}
