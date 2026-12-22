import type { ToolId, ToolStateMap } from '../core/types.ts'
import { TOOLS, type ToolDef } from './tools/registry.ts'

export interface SearchEntry {
  tool: ToolDef
  title: string
  /** For an alias, the state that opens the tool in the matching mode. */
  preset?: Partial<ToolStateMap[ToolId]>
  alias: boolean
  /** Lower-cased text the search matches against. */
  haystack: string
}

/** One entry per tool and one per alias, so "JSON Minifier" opens the JSON tool in Minify. */
const INDEX: SearchEntry[] = TOOLS.flatMap((tool) => [
  {
    tool,
    title: tool.name,
    alias: false,
    haystack: [tool.name, tool.description, tool.group, ...(tool.aliases ?? []).map((a) => a.name)].join(' ').toLowerCase(),
  },
  ...(tool.aliases ?? [])
    .filter((a) => a.name.toLowerCase() !== tool.name.toLowerCase())
    .map((a) => ({
      tool,
      title: a.name,
      preset: a.preset as Partial<ToolStateMap[ToolId]> | undefined,
      alias: true,
      haystack: `${a.name} ${tool.name} ${tool.group}`.toLowerCase(),
    })),
])

/** Every query word must appear; titles that match or start with the query come first. */
export function searchTools(query: string): SearchEntry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const score = (e: SearchEntry) => {
    const title = e.title.toLowerCase()
    return (title.startsWith(words[0]) ? 4 : 0) + (words.every((w) => title.includes(w)) ? 2 : 0) + (e.alias ? 0 : 1)
  }
  return INDEX.filter((e) => words.every((w) => e.haystack.includes(w)))
    .sort((a, b) => score(b) - score(a) || a.title.localeCompare(b.title))
    .slice(0, 24)
}
