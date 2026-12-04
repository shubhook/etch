// Builds the documents the playgrounds render in a sandboxed iframe.
// Framework-free so it can be tested in Node.
//
// Isolation has two layers, and all three playgrounds use both:
//
// 1. The iframe's `sandbox` attribute. Playgrounds that run scripts get
//    `allow-scripts` and nothing else. Without `allow-same-origin` the document
//    has an opaque origin, so it can't read etch's storage, cookies or DOM,
//    even though its scripts run. The CSS playground gets no flags at all, so
//    no script runs in it.
// 2. No network: a Content-Security-Policy <meta> is the first element in
//    every document. It blocks fetch, XHR, WebSocket, EventSource, beacons,
//    workers, nested frames, forms and every external script, style, image,
//    font and media URL. Page code can't lift it: removing the <meta> doesn't
//    revoke a policy, and a second policy can only narrow it.
//
// A <meta> policy can't stop the frame from navigating itself (a link,
// `location = url`, <meta http-equiv="refresh">). The iframe also carries the
// same policy in its `csp` attribute; Chromium then refuses any navigation to
// a page that doesn't accept it. Elsewhere the runtime below cancels link
// clicks and the iframe component reloads the document if it navigates
// anyway. The runtime also removes WebRTC, which CSP doesn't cover.

/** The policy every playground document carries. Keep it identical across tools. */
export const PLAYGROUND_CSP = [
  "default-src 'none'",
  // Inline only: the page's own <script> blocks and the console runtime. eval
  // is allowed because it's a playground; it can't reach the network either.
  "script-src 'unsafe-inline' 'unsafe-eval'",
  "style-src 'unsafe-inline'",
  // Local data only: images drawn from data: or blob: URLs still work.
  'img-src data: blob:',
  'media-src data: blob:',
  'font-src data:',
  "connect-src 'none'",
  "worker-src 'none'",
  "frame-src 'none'",
  "child-src 'none'",
  "object-src 'none'",
  "manifest-src 'none'",
  "form-action 'none'",
  "base-uri 'none'",
].join('; ')

/** The `sandbox` attribute for each kind of playground document. */
export const SANDBOX_SCRIPTS = 'allow-scripts'
export const SANDBOX_NO_SCRIPTS = ''

export type PlaygroundSection = 'html' | 'css' | 'js'

export interface PlaygroundSource {
  html?: string
  css?: string
  js?: string
}

/** Where each section's first line sits in the built document (1-based). */
export type SectionLines = Partial<Record<PlaygroundSection, { start: number; lines: number }>>

export interface PlaygroundDoc {
  /** The full `srcdoc`. */
  doc: string
  lines: SectionLines
}

/** Messages the runtime posts to the parent window. Every message carries the run's token. */
export type RuntimeMessage =
  | { etch: string; type: 'ready' }
  | { etch: string; type: 'log'; level: LogLevel; text: string }
  | { etch: string; type: 'error'; text: string; line: number; col: number }
  | { etch: string; type: 'blocked'; url: string; directive: string }
  | { etch: string; type: 'clear' }
  | { etch: string; type: 'limit' }

export type LogLevel = 'log' | 'info' | 'warn' | 'error' | 'debug'

/** Messages a run may post before the runtime stops forwarding them. */
export const MESSAGE_LIMIT = 1000

/**
 * Keeps page text from closing the element it sits in. `</script` and
 * `</style` are the only sequences that end those elements early; `<!--`
 * inside a script can make the parser skip the real `</script>`.
 */
export function escapeScript(code: string): string {
  return code.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--')
}

export function escapeStyle(css: string): string {
  return css.replace(/<\/(style)/gi, '<\\/$1')
}

const countLines = (s: string) => s.split('\n').length

/**
 * The sandbox document for a playground run. `token` tags the console
 * messages of this run; pass `scripts: false` for documents that never run
 * scripts (no runtime is injected).
 */
export function buildPlaygroundDoc(source: PlaygroundSource, opts: { token: string; scripts: boolean }): PlaygroundDoc {
  const parts: string[] = []
  const lines: SectionLines = {}
  let line = 1
  const push = (text: string) => {
    parts.push(text)
    line += countLines(text) - 1
  }
  const section = (name: PlaygroundSection, text: string) => {
    lines[name] = { start: line, lines: countLines(text) }
    push(text)
  }

  push(
    '<!doctype html><html><head><meta charset="utf-8">' +
      `<meta http-equiv="Content-Security-Policy" content="${PLAYGROUND_CSP}">` +
      '<meta name="viewport" content="width=device-width, initial-scale=1">' +
      '<meta name="referrer" content="no-referrer">',
  )
  if (opts.scripts) push(`<script>${runtimeSource(opts.token)}</script>`)
  if (source.css !== undefined) {
    push('<style>\n')
    section('css', escapeStyle(source.css))
    push('\n</style>')
  }
  push('</head><body>\n')
  if (source.html !== undefined) {
    section('html', source.html)
    push('\n')
  }
  if (source.js !== undefined && opts.scripts) {
    push('<script>\n')
    section('js', escapeScript(source.js))
    push('\n</script>\n')
  }
  push('</body></html>')
  return { doc: parts.join(''), lines }
}

/** Maps a line in the built document back to a section and a line in it. */
export function locateLine(lines: SectionLines, docLine: number): { section: PlaygroundSection; line: number } | null {
  for (const [name, at] of Object.entries(lines) as [PlaygroundSection, { start: number; lines: number }][]) {
    if (docLine >= at.start && docLine < at.start + at.lines) return { section: name, line: docLine - at.start + 1 }
  }
  return null
}

/**
 * A standalone file for download: the page as written, without the sandbox
 * runtime or policy, so it works when opened on its own.
 */
export function exportPlaygroundDoc(source: PlaygroundSource, title = 'Playground'): string {
  const t = title.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!)
  const out = ['<!doctype html>', '<html lang="en">', '<head>', '  <meta charset="utf-8">', '  <meta name="viewport" content="width=device-width, initial-scale=1">', `  <title>${t}</title>`]
  if (source.css?.trim()) out.push('  <style>', indent(escapeStyle(source.css.trim())), '  </style>')
  out.push('</head>', '<body>')
  if (source.html?.trim()) out.push(indent(source.html.trim()))
  if (source.js?.trim()) out.push('  <script>', indent(escapeScript(source.js.trim())), '  </script>')
  out.push('</body>', '</html>', '')
  return out.join('\n')
}

const indent = (s: string) =>
  s
    .split('\n')
    .map((l) => (l ? `    ${l}` : l))
    .join('\n')

/** A token that's unique per run, for matching messages to the run that sent them. */
export function runToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12))
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * The script injected before page code when scripts run. Plain ES2017 in a
 * string so no bundler transform ever touches it. It forwards console output,
 * uncaught errors and CSP violations to the parent, routes alert/confirm/
 * prompt to the console (the sandbox has no `allow-modals`), cancels link
 * navigation and removes WebRTC.
 */
export function runtimeSource(token: string): string {
  // The token is hex from runToken; JSON.stringify keeps any other value inert.
  const literal = JSON.stringify(token).replace(/</g, '\\u003c')
  return RUNTIME.replace('__TOKEN__', () => literal)
}

const RUNTIME = `(function () {
  var TOKEN = __TOKEN__;
  var LIMIT = ${MESSAGE_LIMIT};
  var sent = 0;
  var post = function (msg) {
    if (sent > LIMIT) return;
    sent++;
    msg.etch = TOKEN;
    if (sent > LIMIT) msg = { etch: TOKEN, type: 'limit' };
    try { parent.postMessage(msg, '*'); } catch (e) {}
  };
  var MAX_TEXT = 10000;
  var cut = function (s) { return s.length > MAX_TEXT ? s.slice(0, MAX_TEXT) + '…' : s; };
  var fmt = function (v, depth, seen) {
    var t = typeof v;
    if (t === 'string') return depth ? JSON.stringify(v) : v;
    if (t === 'number' || t === 'boolean' || v === undefined || v === null) return Object.is(v, -0) ? '-0' : String(v);
    if (t === 'bigint') return String(v) + 'n';
    if (t === 'symbol') return v.toString();
    if (t === 'function') return 'ƒ ' + (v.name || 'anonymous') + '()';
    if (seen.indexOf(v) !== -1) return '[Circular]';
    try {
      if (v instanceof Error) return depth ? v.name + ': ' + v.message : (v.stack && v.stack.indexOf(v.message) !== -1 ? v.stack : v.name + ': ' + v.message);
      if (v instanceof Date) return isNaN(v) ? 'Invalid Date' : v.toISOString();
      if (v instanceof RegExp) return String(v);
      if (typeof Node !== 'undefined' && v instanceof Node) {
        if (v.nodeType === 1) {
          var cls = typeof v.className === 'string' && v.className.trim() ? '.' + v.className.trim().split(/\\s+/).join('.') : '';
          return '<' + v.tagName.toLowerCase() + (v.id ? '#' + v.id : '') + cls + '>';
        }
        if (v.nodeType === 3) return '#text ' + JSON.stringify(v.textContent);
        return v.nodeName;
      }
      var inner = seen.concat([v]);
      if (Array.isArray(v)) {
        if (depth > 2) return '[Array(' + v.length + ')]';
        var items = v.slice(0, 100).map(function (x) { return fmt(x, depth + 1, inner); });
        if (v.length > 100) items.push('… ' + (v.length - 100) + ' more');
        return '[' + items.join(', ') + ']';
      }
      if (v instanceof Map) {
        if (depth > 2) return 'Map(' + v.size + ')';
        var m = [];
        v.forEach(function (val, key) { if (m.length < 100) m.push(fmt(key, depth + 1, inner) + ' => ' + fmt(val, depth + 1, inner)); });
        return 'Map(' + v.size + ') {' + m.join(', ') + '}';
      }
      if (v instanceof Set) {
        if (depth > 2) return 'Set(' + v.size + ')';
        var s = [];
        v.forEach(function (val) { if (s.length < 100) s.push(fmt(val, depth + 1, inner)); });
        return 'Set(' + v.size + ') {' + s.join(', ') + '}';
      }
      if (typeof Promise !== 'undefined' && v instanceof Promise) return 'Promise {…}';
      var proto = Object.getPrototypeOf(v);
      var name = proto && proto.constructor && proto.constructor.name;
      var prefix = name && name !== 'Object' ? name + ' ' : '';
      if (depth > 2) return prefix + '{…}';
      var keys = Object.keys(v);
      var props = keys.slice(0, 50).map(function (k) {
        var key = /^[A-Za-z_$][\\w$]*$/.test(k) ? k : JSON.stringify(k);
        return key + ': ' + fmt(v[k], depth + 1, inner);
      });
      if (keys.length > 50) props.push('… ' + (keys.length - 50) + ' more');
      return prefix + (props.length ? '{ ' + props.join(', ') + ' }' : '{}');
    } catch (e) {
      return '[object]';
    }
  };
  var text = function (args) {
    return cut(Array.prototype.map.call(args, function (a) { return fmt(a, 0, []); }).join(' '));
  };
  var log = function (level, args) { post({ type: 'log', level: level, text: text(args) }); };

  ['log', 'info', 'warn', 'error', 'debug'].forEach(function (level) {
    var orig = console[level];
    console[level] = function () {
      log(level, arguments);
      try { orig.apply(console, arguments); } catch (e) {}
    };
  });
  console.dir = console.log;
  console.table = console.log;
  console.trace = console.debug;
  console.assert = function (ok) {
    if (ok) return;
    var rest = Array.prototype.slice.call(arguments, 1);
    log('error', ['Assertion failed' + (rest.length ? ':' : '')].concat(rest));
  };
  var counts = {};
  console.count = function (label) {
    label = label === undefined ? 'default' : String(label);
    counts[label] = (counts[label] || 0) + 1;
    log('log', [label + ': ' + counts[label]]);
  };
  console.countReset = function (label) { counts[label === undefined ? 'default' : String(label)] = 0; };
  var timers = {};
  console.time = function (label) { timers[label === undefined ? 'default' : String(label)] = performance.now(); };
  console.timeLog = console.timeEnd = function (label) {
    label = label === undefined ? 'default' : String(label);
    if (timers[label] === undefined) return;
    log('log', [label + ': ' + (performance.now() - timers[label]).toFixed(1) + ' ms']);
  };
  console.clear = function () { post({ type: 'clear' }); };

  window.alert = function (m) { log('info', ['alert: ' + (m === undefined ? '' : String(m))]); };
  window.confirm = function (m) { log('info', ['confirm: ' + (m === undefined ? '' : String(m)) + ' (returns false here)']); return false; };
  window.prompt = function (m) { log('info', ['prompt: ' + (m === undefined ? '' : String(m)) + ' (returns null here)']); return null; };

  window.addEventListener('error', function (e) {
    if (!(e instanceof ErrorEvent)) return;
    var err = e.error;
    var msg = err instanceof Error ? err.name + ': ' + err.message : String(e.message || err);
    post({ type: 'error', text: cut(msg), line: e.lineno || 0, col: e.colno || 0 });
  });
  window.addEventListener('unhandledrejection', function (e) {
    var r = e.reason;
    post({ type: 'error', text: cut('Uncaught (in promise) ' + (r instanceof Error ? r.name + ': ' + r.message : fmt(r, 1, []))), line: 0, col: 0 });
  });
  document.addEventListener('securitypolicyviolation', function (e) {
    post({ type: 'blocked', url: String(e.blockedURI || ''), directive: String(e.effectiveDirective || e.violatedDirective || '') });
  });
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    var href = a.getAttribute('href') || '';
    if (href.charAt(0) === '#') return;
    e.preventDefault();
    post({ type: 'blocked', url: a.href, directive: 'navigation' });
  }, true);

  ['RTCPeerConnection', 'webkitRTCPeerConnection', 'RTCDataChannel', 'RTCSessionDescription', 'RTCIceCandidate'].forEach(function (n) {
    try { Object.defineProperty(window, n, { value: undefined, writable: false, configurable: false }); } catch (e) {}
  });

  post({ type: 'ready' });
})();`
