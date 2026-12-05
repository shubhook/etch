// Link to the "Tool request" issue form (.github/ISSUE_TEMPLATE/tool-request.yml).

const NEW_ISSUE = 'https://github.com/shubhook/etch/issues/new'

/** The form, with the tool's name filled in when known (e.g. from a search with no results). */
export function toolRequestUrl(name?: string): string {
  const q = new URLSearchParams({ template: 'tool-request.yml', labels: 'enhancement' })
  if (name?.trim()) {
    q.set('title', `[Tool request]: ${name.trim()}`)
    // Issue forms fill a field from a query parameter named after its id.
    q.set('tool', name.trim())
  }
  return `${NEW_ISSUE}?${q}`
}
