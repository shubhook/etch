import type { ToolId, ToolStateMap } from '../../core/types.ts'

export interface ToolProps<T extends ToolId> {
  state: ToolStateMap[T]
  onChange: (state: ToolStateMap[T]) => void
}
