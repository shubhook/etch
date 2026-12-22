import { marked } from 'marked'

/** GitHub-flavored Markdown to HTML. The HTML is not sanitized: show it only in a sandboxed frame. */
export function markdownToHtml(input: string): string {
  return marked.parse(input, { async: false, gfm: true })
}

const STYLE = `body{margin:0;padding:24px 28px;font:15px/1.65 ui-sans-serif,system-ui,sans-serif;color:#1b1b1b;background:#fff;overflow-wrap:break-word}
h1,h2,h3,h4{line-height:1.25;margin:1.6em 0 .5em}h1{font-size:28px}h2{font-size:21px}h3{font-size:17px}body>:first-child{margin-top:0}
a{color:#0b5cad}img{max-width:100%}hr{border:0;border-top:1px solid #ddd;margin:2em 0}
code{font:13px/1.6 ui-monospace,Menlo,monospace;background:#f1f1ef;border-radius:4px;padding:2px 4px}
pre{background:#f1f1ef;border-radius:8px;padding:12px 14px;overflow:auto}pre code{padding:0;background:none}
blockquote{margin:1em 0;padding-left:14px;border-left:3px solid #ddd;color:#555}
table{border-collapse:collapse}th,td{border:1px solid #ddd;padding:6px 10px;text-align:left}`

const DARK = `:root{color-scheme:dark}body{padding:12px 20px;color:#ededed;background:#0d0d0d}a{color:#8ab4ff}hr,th,td{border-color:#2a2a2a}code,pre{background:#1a1a1a}pre code{background:none}blockquote{border-color:#3a3a3a;color:#a0a0a0}`

/** A whole page: light to download, `dark` for the preview frame. Its policy blocks scripts and every load except images. */
export function markdownPage(html: string, dark = false): string {
  return `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src https: data:; style-src 'unsafe-inline'"><base target="_blank"><style>${STYLE}${dark ? DARK : ''}</style>${html}`
}
