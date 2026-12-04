// GitHub URL parsing: owner, repo, ref, path and what the link points at,
// plus the clone, raw, API and CDN links for it. Uses the native URL.

export type GithubKind =
  | 'repo'
  | 'tree'
  | 'blob'
  | 'raw'
  | 'issue'
  | 'pull'
  | 'commit'
  | 'release'
  | 'releases'
  | 'compare'
  | 'actions'
  | 'wiki'
  | 'user'
  | 'other'

export interface GithubUrl {
  kind: GithubKind
  owner: string
  repo: string | null
  ref: string | null
  path: string | null
  number: number | null
  sha: string | null
  /** Line or line range from #L10-L20. */
  lines: string | null
  /** Everything after the repo that wasn't recognized. */
  rest: string | null
  links: { label: string; url: string }[]
  notes: string[]
}

const KIND_LABEL: Record<GithubKind, string> = {
  repo: 'Repository',
  tree: 'Directory',
  blob: 'File',
  raw: 'Raw file',
  issue: 'Issue',
  pull: 'Pull request',
  commit: 'Commit',
  release: 'Release',
  releases: 'Releases',
  compare: 'Comparison',
  actions: 'Actions',
  wiki: 'Wiki',
  user: 'User or organization',
  other: 'Other page',
}

export function githubKindLabel(kind: GithubKind): string {
  return KIND_LABEL[kind]
}

/** Accepts https/ssh/git URLs, raw.githubusercontent.com, api.github.com and "owner/repo". */
export function parseGithubUrl(input: string): GithubUrl {
  const raw = input.trim()
  if (!raw) throw new Error('Enter a GitHub URL or owner/repo')

  let host = 'github.com'
  let parts: string[]
  let hash = ''
  const ssh = /^(?:ssh:\/\/)?git@([^:/]+)[:/](.+)$/.exec(raw)
  if (ssh) {
    host = ssh[1]
    parts = ssh[2].split('/')
  } else if (/^[\w.-]+\/[\w.-]+$/.test(raw) && !raw.includes('.com')) {
    parts = raw.split('/')
  } else {
    let u: URL
    try {
      u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw.replace(/^git\+/, '') : `https://${raw}`)
    } catch {
      throw new Error(`"${raw}" is not a URL`)
    }
    host = u.hostname.replace(/^www\./, '')
    hash = u.hash
    parts = u.pathname
      .split('/')
      .filter(Boolean)
      .map((p) => decodeURIComponent(p))
  }

  const notes: string[] = []
  if (!/(^|\.)github\.com$|^raw\.githubusercontent\.com$|^github\.io$/.test(host) && !host.endsWith('.github.io')) {
    notes.push(`${host} is not github.com; read as a GitHub Enterprise URL`)
  }

  // api.github.com/repos/owner/repo/...
  if (host === 'api.github.com' && parts[0] === 'repos') parts = parts.slice(1)
  // raw.githubusercontent.com/owner/repo/ref/path
  let kind: GithubKind = 'repo'
  let ref: string | null = null
  let path: string | null = null
  let num: number | null = null
  let sha: string | null = null
  let rest: string | null = null

  // owner.github.io Pages sites
  if (host.endsWith('.github.io')) {
    const owner = host.replace(/\.github\.io$/, '')
    const repo = parts[0] ?? `${owner}.github.io`
    return finish({ kind: 'repo', owner, repo, ref: null, path: parts.slice(1).join('/') || null, number: null, sha: null, lines: null, rest: null, links: [], notes: [...notes, 'GitHub Pages site; the repo is a guess from the URL'] }, 'github.com')
  }

  const [owner, repoRaw, section, ...tail] = parts
  if (!owner) throw new Error('No owner in the URL')
  const repo = repoRaw?.replace(/\.git$/, '') ?? null

  if (host === 'raw.githubusercontent.com') {
    kind = 'raw'
    // refs/heads/main/... is the long form.
    const t = section === 'refs' && (tail[0] === 'heads' || tail[0] === 'tags') ? tail.slice(1) : [section, ...tail]
    ref = t[0] ?? null
    path = t.slice(1).join('/') || null
    if (ref && ref.includes('/')) notes.push('Branch names with / are ambiguous in URLs; the first segment is taken as the ref')
  } else if (!repo) kind = 'user'
  else if (!section) kind = 'repo'
  else if (section === 'tree' || section === 'blob') {
    kind = section
    ref = tail[0] ?? null
    path = tail.slice(1).join('/') || null
    if (tail.length > 1) notes.push('If the branch name contains /, part of it is read as the path')
  } else if (section === 'issues' && /^\d+$/.test(tail[0] ?? '')) {
    kind = 'issue'
    num = Number(tail[0])
  } else if ((section === 'pull' || section === 'pulls') && /^\d+$/.test(tail[0] ?? '')) {
    kind = 'pull'
    num = Number(tail[0])
    rest = tail.slice(1).join('/') || null
  } else if ((section === 'commit' || section === 'commits') && /^[0-9a-f]{7,40}$/i.test(tail[0] ?? '')) {
    kind = 'commit'
    sha = tail[0]
  } else if (section === 'releases' && tail[0] === 'tag' && tail[1]) {
    kind = 'release'
    ref = tail.slice(1).join('/')
  } else if (section === 'releases') kind = 'releases'
  else if (section === 'compare') {
    kind = 'compare'
    ref = tail.join('/') || null
  } else if (section === 'actions') kind = 'actions'
  else if (section === 'wiki') {
    kind = 'wiki'
    path = tail.join('/') || null
  } else {
    kind = 'other'
    rest = [section, ...tail].join('/')
  }

  const lines = /^#L(\d+)(?:C\d+)?(?:-L(\d+)(?:C\d+)?)?$/.exec(hash)
  return finish(
    { kind, owner, repo, ref, path, number: num, sha, lines: lines ? (lines[2] ? `${lines[1]}–${lines[2]}` : lines[1]) : null, rest, links: [], notes },
    host === 'raw.githubusercontent.com' || host === 'api.github.com' ? 'github.com' : host,
  )
}

function finish(g: GithubUrl, host: string): GithubUrl {
  const web = `https://${host}`
  const api = host === 'github.com' ? 'https://api.github.com' : `https://${host}/api/v3`
  const links: { label: string; url: string }[] = []
  if (!g.repo) {
    links.push({ label: 'Profile', url: `${web}/${g.owner}` }, { label: 'API', url: `${api}/users/${g.owner}` })
    return { ...g, links }
  }
  const slug = `${g.owner}/${g.repo}`
  const enc = (p: string) => p.split('/').map(encodeURIComponent).join('/')
  links.push(
    { label: 'Repository', url: `${web}/${slug}` },
    { label: 'Clone (HTTPS)', url: `${web}/${slug}.git` },
    { label: 'Clone (SSH)', url: `git@${host}:${slug}.git` },
  )
  if (host === 'github.com') links.push({ label: 'GitHub CLI', url: `gh repo clone ${slug}` })
  const ref = g.ref ?? 'HEAD'
  if ((g.kind === 'blob' || g.kind === 'raw') && g.path) {
    links.push({ label: 'File', url: `${web}/${slug}/blob/${ref}/${enc(g.path)}${g.lines ? `#L${g.lines.replace('–', '-L')}` : ''}` })
    if (host === 'github.com') {
      links.push(
        { label: 'Raw', url: `https://raw.githubusercontent.com/${slug}/${ref}/${enc(g.path)}` },
        { label: 'jsDelivr CDN', url: `https://cdn.jsdelivr.net/gh/${slug}@${ref}/${enc(g.path)}` },
      )
    }
    links.push({ label: 'API contents', url: `${api}/repos/${slug}/contents/${enc(g.path)}${g.ref ? `?ref=${encodeURIComponent(g.ref)}` : ''}` })
  } else if (g.kind === 'tree') {
    links.push({ label: 'Directory', url: `${web}/${slug}/tree/${ref}${g.path ? `/${enc(g.path)}` : ''}` })
    links.push({ label: 'API contents', url: `${api}/repos/${slug}/contents/${g.path ? enc(g.path) : ''}${g.ref ? `?ref=${encodeURIComponent(g.ref)}` : ''}` })
    if (host === 'github.com' && g.ref) links.push({ label: 'Download ZIP', url: `${web}/${slug}/archive/${g.ref}.zip` })
  } else if (g.kind === 'issue' || g.kind === 'pull') {
    links.push({ label: g.kind === 'issue' ? 'Issue' : 'Pull request', url: `${web}/${slug}/${g.kind === 'issue' ? 'issues' : 'pull'}/${g.number}` })
    links.push({ label: 'API', url: `${api}/repos/${slug}/${g.kind === 'issue' ? 'issues' : 'pulls'}/${g.number}` })
    if (g.kind === 'pull') links.push({ label: 'Diff', url: `${web}/${slug}/pull/${g.number}.diff` }, { label: 'Patch', url: `${web}/${slug}/pull/${g.number}.patch` })
  } else if (g.kind === 'commit' && g.sha) {
    links.push(
      { label: 'Commit', url: `${web}/${slug}/commit/${g.sha}` },
      { label: 'API', url: `${api}/repos/${slug}/commits/${g.sha}` },
      { label: 'Patch', url: `${web}/${slug}/commit/${g.sha}.patch` },
    )
  } else if (g.kind === 'release' && g.ref) {
    links.push({ label: 'Release', url: `${web}/${slug}/releases/tag/${g.ref}` }, { label: 'API', url: `${api}/repos/${slug}/releases/tags/${g.ref}` })
    if (host === 'github.com') links.push({ label: 'Source (.zip)', url: `${web}/${slug}/archive/refs/tags/${g.ref}.zip` })
  } else {
    links.push({ label: 'API', url: `${api}/repos/${slug}` })
  }
  return { ...g, links }
}
