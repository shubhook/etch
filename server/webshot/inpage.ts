// Code that runs inside the captured page (passed to page.evaluate). Each
// exported function is serialized on its own, so it must not use anything
// from outside its body: helpers live inside.

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

export interface Block extends Box {
  /** A select rule that picks this block again: "#id", a [data-testid] selector or a css: path. */
  select: string
  /** What the block holds: its first heading, or the start of its text. */
  label: string
  tag: string
}

export interface Resolved {
  box: Box
  select: string
  label: string
}

export interface InspectResult {
  page: { width: number; height: number }
  blocks: Block[]
  /** The element the rule picked, or null when the rule is "page"/"viewport" or failed. */
  target: Resolved | null
  error: string | null
}

/**
 * Lists the visible content blocks and resolves a select rule to one of them.
 * A block is a box that draws itself (border, shadow, background), a semantic
 * box (section, article, figure, code, table, media, list item, form), or a
 * container that opens with a heading. Rules:
 * - "auto": the URL's #anchor, else a site preset (GitHub issue body), else the
 *   main article, else the biggest block on the first screen, else the visible area
 * - "box:x,y,width,height": that area of the page, in CSS px (any page, any area)
 * - "#id" or "anchor:id": that element
 * - "github:issue-body", "github:title", "github:comment:N" (1 = the issue body)
 * - "text:Some words": the block around the first match
 * - "block:N": the Nth block of the list
 * - "css:selector" or any other string: a CSS selector
 * Elements are widened to the nearest box that draws its own border or shadow,
 * so a capture never cuts through a card.
 */
export function inspectPage(args: { rule: string; hash: string }): InspectResult {
  const MIN_W = 160
  const MAX_BLOCKS = 200
  const MIN_H = 32
  const docW = document.documentElement.scrollWidth
  const docH = document.documentElement.scrollHeight

  const clear = (c: string) => c === 'transparent' || /rgba?\([^)]*,\s*0(\.0+)?\)$/.test(c)
  const pageBox = (el: Element): Box => {
    const r = el.getBoundingClientRect()
    return { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height }
  }
  const visible = (el: Element) => {
    const r = el.getBoundingClientRect()
    if (r.width < 1 || r.height < 1) return false
    const cs = getComputedStyle(el)
    return cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.05
  }
  /** Draws its own frame: a border on at least three sides, or a box shadow. */
  const framed = (el: Element) => {
    const cs = getComputedStyle(el)
    if (cs.boxShadow && cs.boxShadow !== 'none') return true
    let sides = 0
    for (const s of ['Top', 'Right', 'Bottom', 'Left'] as const) {
      const w = parseFloat(cs.getPropertyValue(`border-${s.toLowerCase()}-width`))
      const style = cs.getPropertyValue(`border-${s.toLowerCase()}-style`)
      const color = cs.getPropertyValue(`border-${s.toLowerCase()}-color`)
      if (w > 0 && style !== 'none' && !clear(color)) sides++
    }
    return sides >= 3
  }
  const filled = (el: Element) => {
    const cs = getComputedStyle(el)
    return !clear(cs.backgroundColor) && parseFloat(cs.borderTopLeftRadius) > 0
  }
  const tooBig = (b: Box) => b.height > Math.max(2400, innerHeight * 3) || (b.width > docW * 0.95 && b.height > docH * 0.5)

  /** Widen to the nearest framed ancestor (or a filled, rounded one), within reason. */
  const toCard = (el: Element): Element => {
    let fallback: Element | null = null
    let e: Element | null = el
    for (let depth = 0; e && e !== document.body && depth < 10; depth++, e = e.parentElement) {
      const b = pageBox(e)
      if (tooBig(b)) break
      if (b.width >= MIN_W && b.height >= MIN_H) {
        if (framed(e)) return e
        if (!fallback && filled(e) && b.height >= 64) fallback = e
      }
    }
    if (fallback) return fallback
    // No frame around it: the first block-level ancestor big enough to read.
    // Inline boxes are skipped; they hug the text and cut off what sits beside it.
    for (e = el; e && e !== document.body; e = e.parentElement) {
      const b = pageBox(e)
      if (b.width >= MIN_W && b.height >= MIN_H && !getComputedStyle(e).display.startsWith('inline')) return e
    }
    return el
  }

  const githubComments = () =>
    [
      ...document.querySelectorAll(
        '[data-testid="issue-body-viewer"], [data-testid^="comment-viewer-outer-box"], .timeline-comment, .review-comment',
      ),
    ].filter(visible)
  // Cards of GitHub comments in page order, so a block can be named github:comment:N.
  const githubCards = location.hostname === 'github.com' ? githubComments().map((c) => toCard(c)) : []
  const cssEscape = (s: string) => CSS.escape(s)
  const ruleFor = (el: Element): string => {
    const gh = githubCards.indexOf(el)
    if (gh >= 0) return gh === 0 ? 'github:issue-body' : `github:comment:${gh + 1}`
    if (el.id && !/\d{6,}|[:.]/.test(el.id) && document.querySelectorAll(`#${cssEscape(el.id)}`).length === 1) return `#${el.id}`
    const tid = el.getAttribute('data-testid')
    if (tid && document.querySelectorAll(`[data-testid="${tid}"]`).length === 1) return `[data-testid="${tid}"]`
    if (el.id && document.querySelectorAll(`#${cssEscape(el.id)}`).length === 1) return `#${el.id}`
    // A child path from the nearest ancestor with a unique id.
    const parts: string[] = []
    let e: Element | null = el
    while (e && e !== document.body) {
      if (e !== el && e.id && document.querySelectorAll(`#${cssEscape(e.id)}`).length === 1) {
        parts.unshift(`#${cssEscape(e.id)}`)
        break
      }
      const parent: Element | null = e.parentElement
      const same = parent ? [...parent.children].filter((c) => c.tagName === e!.tagName) : []
      parts.unshift(same.length > 1 ? `${e.tagName.toLowerCase()}:nth-of-type(${same.indexOf(e) + 1})` : e.tagName.toLowerCase())
      e = parent
    }
    return `css:${parts.join(' > ')}`
  }
  const labelFor = (el: Element): string => {
    const heading = el.querySelector('h1, h2, h3, h4, [role=heading], strong, b')
    const text = (heading?.textContent?.trim() ? heading.textContent : (el as HTMLElement).innerText || el.textContent || '')
      .replace(/\s+/g, ' ')
      .trim()
    const alt = el.getAttribute('alt') || el.querySelector('img[alt]')?.getAttribute('alt') || ''
    const best = text || alt.trim()
    return best.length > 72 ? `${best.slice(0, 71)}…` : best || el.tagName.toLowerCase()
  }

  // ---- the block list ----
  const SEMANTIC = /^(PRE|TABLE|ARTICLE|FIGURE|BLOCKQUOTE|SECTION|ASIDE|FORM|LI|HEADER|FOOTER|NAV|IMG|PICTURE|VIDEO|CANVAS|IFRAME|svg)$/
  /** Paints a box of its own: a background color or image (gradients included). */
  const painted = (el: Element) => {
    const cs = getComputedStyle(el)
    return !clear(cs.backgroundColor) || (cs.backgroundImage !== 'none' && cs.backgroundImage !== '')
  }
  /** A block-level box whose first or second child is a heading: a section of the page. */
  const headed = (el: Element) => {
    if (getComputedStyle(el).display.startsWith('inline')) return false
    const kids = [...el.children].slice(0, 2)
    return kids.some((k) => /^H[1-4]$/.test(k.tagName) || k.getAttribute('role') === 'heading')
  }
  const isCandidate = (el: Element) => {
    if (!visible(el)) return false
    const b = pageBox(el)
    if (b.width < 200 || b.height < 40 || tooBig(b)) return false
    // Off to the side (closed menus, carousel slides out of view).
    if (b.x + b.width <= 0 || b.x >= docW) return false
    const pos = getComputedStyle(el).position
    if (pos === 'fixed' || pos === 'sticky') return false
    return framed(el) || SEMANTIC.test(el.tagName) || painted(el) || headed(el)
  }
  const found: Element[] = []
  for (const el of document.body.querySelectorAll('*')) if (isCandidate(el)) found.push(el)
  const foundSet = new Set(found)
  // A box that fills its framed parent (within 4px) is the same block twice: keep the outer one.
  const same = (a: Box, b: Box) =>
    Math.abs(a.x - b.x) <= 4 && Math.abs(a.y - b.y) <= 4 && Math.abs(a.width - b.width) <= 8 && Math.abs(a.height - b.height) <= 8
  const kept = found.filter((el) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      if (foundSet.has(p)) return !same(pageBox(el), pageBox(p))
    }
    return true
  })
  const blocks: Block[] = kept.slice(0, MAX_BLOCKS).map((el) => ({ ...pageBox(el), select: ruleFor(el), label: labelFor(el), tag: el.tagName.toLowerCase() }))

  // ---- the rule ----
  const pick = (el: Element | null): Element | null => {
    if (!el) return null
    if (!visible(el)) {
      // e.g. a zero-height anchor: use its parent box.
      const p = el.parentElement
      return p && p !== document.body ? toCard(p) : null
    }
    return toCard(el)
  }
  const byText = (needle: string): Element | null => {
    const want = needle.toLowerCase()
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (n.textContent?.toLowerCase().includes(want) && n.parentElement && visible(n.parentElement)) return n.parentElement
    }
    // The words may span several text nodes: the smallest element whose text has them.
    let best: Element | null = null
    for (const el of document.body.querySelectorAll('*')) {
      if ((el as HTMLElement).innerText?.toLowerCase().includes(want) && visible(el)) best = el
    }
    return best
  }
  const byId = (id: string) => document.getElementById(id) ?? document.querySelector(`[name="${cssEscape(id)}"]`)

  let el: Element | null = null
  let error: string | null = null
  const rule = args.rule.trim() || 'auto'
  const anchor = decodeURIComponent(args.hash.replace(/^#/, ''))
  try {
    if (rule === 'page' || rule === 'viewport') {
      el = null
    } else if (rule === 'auto') {
      // GitHub line anchors (#L10-L20) point at code lines: take the file box around them.
      const line = anchor.match(/^L(\d+)/)
      el = anchor ? pick(byId(anchor) ?? (line ? byId(`LC${line[1]}`) : null)) : null
      if (!el && location.hostname === 'github.com') el = pick(githubComments()[0] ?? null)
      if (!el) el = pick(document.querySelector('main article, article, [role=main] article'))
      if (!el) {
        // Any other page: the biggest block that starts on the first screen
        // (usually the hero), else the visible area itself.
        const first = blocks.filter((b) => b.y < innerHeight).sort((a, b) => b.width * b.height - a.width * a.height)[0]
        const box = first ?? { x: 0, y: scrollY, width: innerWidth, height: innerHeight }
        const select = first?.select ?? `box:0,${Math.round(scrollY)},${innerWidth},${innerHeight}`
        return { page: { width: docW, height: docH }, blocks, target: { box, select, label: first?.label ?? 'Visible area' }, error: null }
      }
    } else if (rule.startsWith('#') || rule.startsWith('anchor:')) {
      const id = rule.replace(/^anchor:|^#/, '')
      el = pick(byId(id))
      if (!el) error = `No element with id "${id}"`
    } else if (rule === 'github:issue-body' || rule === 'github:body') {
      el = pick(githubComments()[0] ?? null)
      if (!el) error = 'No GitHub issue or PR body on this page'
    } else if (rule === 'github:title') {
      el = document.querySelector('[data-testid="issue-header"], .gh-header-show, .gh-header')
      if (!el) error = 'No GitHub title header on this page'
    } else if (rule.startsWith('github:comment:')) {
      const n = Number(rule.slice(15))
      const all = githubComments()
      el = Number.isInteger(n) && n >= 1 ? pick(all[n - 1] ?? null) : null
      if (!el) error = `No comment ${rule.slice(15)}; this page shows ${all.length} (1 is the issue body)`
    } else if (rule.startsWith('text:')) {
      const text = rule.slice(5).trim()
      el = text ? pick(byText(text)) : null
      if (!el) error = `No visible text matches "${text}"`
    } else if (rule.startsWith('box:')) {
      const [x, y, width, height] = rule.slice(4).split(',').map(Number)
      if (![x, y, width, height].every(Number.isFinite) || width < 1 || height < 1) {
        error = `"${rule}" is not an area; write box:x,y,width,height in CSS px`
      } else {
        // Clamped to the page, so the capture never reaches past its edges.
        const left = Math.min(Math.max(0, x), docW - 1)
        const top = Math.min(Math.max(0, y), docH - 1)
        const box = { x: left, y: top, width: Math.min(width, docW - left), height: Math.min(height, docH - top) }
        return { page: { width: docW, height: docH }, blocks, target: { box, select: rule, label: 'Selected area' }, error: null }
      }
    } else if (rule.startsWith('block:')) {
      const n = Number(rule.slice(6))
      const b = blocks[n - 1]
      if (b) return { page: { width: docW, height: docH }, blocks, target: { box: b, select: b.select, label: b.label }, error: null }
      error = `No block ${rule.slice(6)}; the page has ${blocks.length}`
    } else {
      const sel = rule.replace(/^css:/, '')
      const match = document.querySelector(sel)
      if (!match) error = `Nothing matches the selector ${sel}`
      // An explicit selector is taken as given, not widened to a card.
      else el = match
    }
  } catch (err) {
    error = err instanceof Error ? err.message : String(err)
  }

  const target = el ? { box: pageBox(el), select: ruleFor(el), label: labelFor(el) } : null
  return { page: { width: docW, height: docH }, blocks, target, error }
}

/**
 * Hides what covers a capture: fixed and sticky bars (except the target's own
 * ancestors) and cookie or consent banners.
 */
export function tidyPage(args: { sticky: boolean; banners: boolean }) {
  const style = document.createElement('style')
  const rules: string[] = []
  if (args.banners) {
    rules.push(
      '[id*="cookie" i], [class*="cookie" i], [id*="consent" i], [class*="consent" i], [id*="gdpr" i], [class*="gdpr" i], [aria-label*="cookie" i] { display: none !important; }',
    )
  }
  rules.push('*, *::before, *::after { animation-play-state: paused !important; caret-color: transparent !important; }')
  style.textContent = rules.join('\n')
  document.head.append(style)
  if (args.sticky) {
    for (const el of document.body.querySelectorAll('*')) {
      const pos = getComputedStyle(el).position
      if (pos === 'fixed' || pos === 'sticky') (el as HTMLElement).style.setProperty('visibility', 'hidden', 'important')
    }
  }
}
