// Reference data: HTTP status codes, headers and MIME types, with search.

export interface RefEntry {
  /** The code, header name or MIME type. */
  key: string
  title: string
  detail: string
  /** Group heading: "2xx Success", "Request", "Images"… */
  group: string
  /** Extra words search matches (file extensions, aliases). */
  tags?: string
}

const status = (code: number, title: string, detail: string): RefEntry => ({
  key: String(code),
  title,
  detail,
  group: { 1: '1xx Informational', 2: '2xx Success', 3: '3xx Redirection', 4: '4xx Client error', 5: '5xx Server error' }[Math.floor(code / 100)]!,
})

export const STATUS_CODES: RefEntry[] = [
  status(100, 'Continue', 'The server got the request headers; send the body.'),
  status(101, 'Switching Protocols', 'The server is switching protocols as asked, e.g. to WebSocket.'),
  status(103, 'Early Hints', 'Preload hints (Link headers) sent before the final response.'),
  status(200, 'OK', 'The request succeeded.'),
  status(201, 'Created', 'A new resource was created; Location usually points to it.'),
  status(202, 'Accepted', 'Accepted for processing, which has not finished.'),
  status(203, 'Non-Authoritative Information', 'A proxy changed the origin server\'s response.'),
  status(204, 'No Content', 'Succeeded with no body to return.'),
  status(205, 'Reset Content', 'Succeeded; the client should reset the form or view.'),
  status(206, 'Partial Content', 'Part of the resource, answering a Range request.'),
  status(207, 'Multi-Status', 'WebDAV: several status codes for several resources.'),
  status(208, 'Already Reported', 'WebDAV: members already listed earlier in the response.'),
  status(226, 'IM Used', 'The response applies instance manipulations (delta encoding).'),
  status(300, 'Multiple Choices', 'Several representations; the client picks one.'),
  status(301, 'Moved Permanently', 'The resource has a new permanent URL. Clients may change POST to GET.'),
  status(302, 'Found', 'Temporarily at another URL. Clients may change POST to GET.'),
  status(303, 'See Other', 'Fetch the result at another URL with GET (after a POST).'),
  status(304, 'Not Modified', 'The cached copy is still valid (conditional request).'),
  status(307, 'Temporary Redirect', 'Temporarily at another URL; repeat with the same method and body.'),
  status(308, 'Permanent Redirect', 'Permanently at another URL; repeat with the same method and body.'),
  status(400, 'Bad Request', 'The server can\'t read the request (bad syntax, invalid body).'),
  status(401, 'Unauthorized', 'Authentication is missing or invalid. Comes with WWW-Authenticate.'),
  status(402, 'Payment Required', 'Reserved; some APIs use it for billing limits.'),
  status(403, 'Forbidden', 'Authenticated, but not allowed to do this.'),
  status(404, 'Not Found', 'No resource at this URL.'),
  status(405, 'Method Not Allowed', 'The URL exists but not for this method. Allow lists the ones that work.'),
  status(406, 'Not Acceptable', 'Nothing matches the Accept headers.'),
  status(407, 'Proxy Authentication Required', 'Authenticate with the proxy first.'),
  status(408, 'Request Timeout', 'The client took too long to send the request.'),
  status(409, 'Conflict', 'Conflicts with the current state, e.g. an edit conflict.'),
  status(410, 'Gone', 'Removed for good, with no forwarding address.'),
  status(411, 'Length Required', 'Content-Length is required.'),
  status(412, 'Precondition Failed', 'An If-Match / If-Unmodified-Since condition failed.'),
  status(413, 'Content Too Large', 'The body is larger than the server accepts.'),
  status(414, 'URI Too Long', 'The URL is longer than the server accepts.'),
  status(415, 'Unsupported Media Type', 'The server doesn\'t accept this Content-Type.'),
  status(416, 'Range Not Satisfiable', 'The Range is outside the resource.'),
  status(417, 'Expectation Failed', 'The Expect header can\'t be met.'),
  status(418, "I'm a teapot", 'An April Fools\' joke (RFC 2324) that some servers return.'),
  status(421, 'Misdirected Request', 'Sent to a server that can\'t answer for this host.'),
  status(422, 'Unprocessable Content', 'Well-formed but semantically invalid, e.g. validation errors.'),
  status(423, 'Locked', 'WebDAV: the resource is locked.'),
  status(424, 'Failed Dependency', 'WebDAV: failed because another request failed.'),
  status(425, 'Too Early', 'The server won\'t risk processing a request that might be replayed.'),
  status(426, 'Upgrade Required', 'Switch to another protocol (see Upgrade).'),
  status(428, 'Precondition Required', 'The request must be conditional (If-Match) to avoid lost updates.'),
  status(429, 'Too Many Requests', 'Rate limited. Retry-After says when to try again.'),
  status(431, 'Request Header Fields Too Large', 'Headers (often cookies) are too large.'),
  status(451, 'Unavailable For Legal Reasons', 'Blocked for legal reasons, e.g. a court order.'),
  status(500, 'Internal Server Error', 'Something failed on the server.'),
  status(501, 'Not Implemented', 'The server doesn\'t support this method.'),
  status(502, 'Bad Gateway', 'A gateway or proxy got an invalid response upstream.'),
  status(503, 'Service Unavailable', 'Overloaded or down for maintenance. Retry-After may say when.'),
  status(504, 'Gateway Timeout', 'A gateway or proxy timed out waiting upstream.'),
  status(505, 'HTTP Version Not Supported', 'The server doesn\'t support this HTTP version.'),
  status(506, 'Variant Also Negotiates', 'Content negotiation is misconfigured on the server.'),
  status(507, 'Insufficient Storage', 'WebDAV: the server can\'t store what\'s needed.'),
  status(508, 'Loop Detected', 'WebDAV: an infinite loop while processing.'),
  status(510, 'Not Extended', 'More extensions to the request are required.'),
  status(511, 'Network Authentication Required', 'Log in to the network, e.g. a captive portal.'),
]

const header = (key: string, group: 'Request' | 'Response' | 'Both' | 'Security' | 'CORS' | 'Caching', detail: string, example: string): RefEntry => ({
  key,
  title: example,
  detail,
  group,
})

export const HEADERS: RefEntry[] = [
  header('Accept', 'Request', 'Media types the client can handle, with q-values for preference.', 'Accept: application/json, text/plain;q=0.9'),
  header('Accept-Encoding', 'Request', 'Compression the client understands.', 'Accept-Encoding: gzip, br, zstd'),
  header('Accept-Language', 'Request', 'Preferred languages for the response.', 'Accept-Language: en-US, en;q=0.8'),
  header('Authorization', 'Request', 'Credentials for the server, e.g. a bearer token.', 'Authorization: Bearer eyJhbGciOi…'),
  header('Cookie', 'Request', 'Cookies the server set earlier.', 'Cookie: session=abc123; theme=dark'),
  header('Host', 'Request', 'The domain (and port) the request is for. Required in HTTP/1.1.', 'Host: api.example.com'),
  header('If-Match', 'Request', 'Only act if the resource\'s ETag matches (safe updates).', 'If-Match: "33a64df5"'),
  header('If-None-Match', 'Request', 'Return 304 if the ETag still matches (cache revalidation).', 'If-None-Match: "33a64df5"'),
  header('If-Modified-Since', 'Request', 'Return 304 if unchanged since this date.', 'If-Modified-Since: Wed, 21 Oct 2025 07:28:00 GMT'),
  header('Origin', 'Request', 'Where a cross-origin or POST request comes from.', 'Origin: https://app.example.com'),
  header('Range', 'Request', 'Ask for part of a resource (resumable downloads, video).', 'Range: bytes=0-1023'),
  header('Referer', 'Request', 'The page that linked to this request (spelled with one r).', 'Referer: https://example.com/page'),
  header('User-Agent', 'Request', 'Identifies the client software.', 'User-Agent: Mozilla/5.0 (Macintosh; …)'),
  header('Idempotency-Key', 'Request', 'Lets a server spot retried requests (common in payment APIs).', 'Idempotency-Key: 8e03978e-40d5-43e8'),
  header('Forwarded', 'Request', 'Client details a proxy saw (standard form of X-Forwarded-*).', 'Forwarded: for=192.0.2.60;proto=https'),
  header('X-Forwarded-For', 'Request', 'Client IP chain added by proxies (de facto standard).', 'X-Forwarded-For: 203.0.113.7, 10.0.0.2'),
  header('X-Request-ID', 'Request', 'An ID for tracing one request through services.', 'X-Request-ID: f058ebd6-02f7-4d3f'),
  header('Content-Type', 'Both', 'The media type of the body.', 'Content-Type: application/json; charset=utf-8'),
  header('Content-Length', 'Both', 'Body size in bytes.', 'Content-Length: 348'),
  header('Content-Encoding', 'Both', 'Compression applied to the body.', 'Content-Encoding: br'),
  header('Connection', 'Both', 'Keep the connection open or close it (HTTP/1.1 only).', 'Connection: keep-alive'),
  header('Date', 'Both', 'When the message was sent.', 'Date: Wed, 21 Oct 2025 07:28:00 GMT'),
  header('Location', 'Response', 'Where to go next: the redirect target or a created resource.', 'Location: /orders/42'),
  header('Set-Cookie', 'Response', 'Store a cookie. Add HttpOnly, Secure and SameSite.', 'Set-Cookie: session=abc; HttpOnly; Secure; SameSite=Lax'),
  header('WWW-Authenticate', 'Response', 'How to authenticate (with a 401).', 'WWW-Authenticate: Bearer realm="api"'),
  header('Retry-After', 'Response', 'How long to wait (with 429 or 503).', 'Retry-After: 120'),
  header('Allow', 'Response', 'Methods the resource supports (with a 405).', 'Allow: GET, POST, HEAD'),
  header('Content-Disposition', 'Response', 'Show inline or download as a file with a name.', 'Content-Disposition: attachment; filename="report.pdf"'),
  header('Content-Range', 'Response', 'Which part of the resource this is (with 206).', 'Content-Range: bytes 0-1023/146515'),
  header('Accept-Ranges', 'Response', 'Whether Range requests are supported.', 'Accept-Ranges: bytes'),
  header('Link', 'Response', 'Related URLs: pagination, preload, canonical.', 'Link: </page/2>; rel="next"'),
  header('Server', 'Response', 'The server software (often hidden).', 'Server: nginx'),
  header('Vary', 'Caching', 'Request headers that change the response; caches key on them.', 'Vary: Accept-Encoding, Origin'),
  header('Cache-Control', 'Caching', 'Caching rules for browsers and CDNs.', 'Cache-Control: public, max-age=31536000, immutable'),
  header('ETag', 'Caching', 'A version tag for the response, used for revalidation.', 'ETag: "33a64df5"'),
  header('Last-Modified', 'Caching', 'When the resource last changed.', 'Last-Modified: Tue, 20 Oct 2025 10:00:00 GMT'),
  header('Expires', 'Caching', 'An absolute expiry date (Cache-Control max-age wins).', 'Expires: Thu, 01 Jan 2026 00:00:00 GMT'),
  header('Age', 'Caching', 'Seconds the response has been in a shared cache.', 'Age: 24'),
  header('Access-Control-Allow-Origin', 'CORS', 'Which origin may read the response.', 'Access-Control-Allow-Origin: https://app.example.com'),
  header('Access-Control-Allow-Methods', 'CORS', 'Methods allowed in cross-origin requests (preflight).', 'Access-Control-Allow-Methods: GET, POST, PUT'),
  header('Access-Control-Allow-Headers', 'CORS', 'Request headers allowed cross-origin (preflight).', 'Access-Control-Allow-Headers: Content-Type, Authorization'),
  header('Access-Control-Allow-Credentials', 'CORS', 'Allow cookies and auth on cross-origin requests.', 'Access-Control-Allow-Credentials: true'),
  header('Access-Control-Expose-Headers', 'CORS', 'Response headers scripts may read cross-origin.', 'Access-Control-Expose-Headers: X-Total-Count'),
  header('Access-Control-Max-Age', 'CORS', 'How long a preflight result may be cached, in seconds.', 'Access-Control-Max-Age: 600'),
  header('Access-Control-Request-Method', 'CORS', 'Sent in a preflight: the method the real request will use.', 'Access-Control-Request-Method: PUT'),
  header('Strict-Transport-Security', 'Security', 'Use HTTPS only for this site (HSTS).', 'Strict-Transport-Security: max-age=63072000; includeSubDomains; preload'),
  header('Content-Security-Policy', 'Security', 'Where scripts, styles and other content may load from.', "Content-Security-Policy: default-src 'self'"),
  header('X-Content-Type-Options', 'Security', 'Stop browsers guessing the content type.', 'X-Content-Type-Options: nosniff'),
  header('X-Frame-Options', 'Security', 'Whether the page may be framed (use CSP frame-ancestors now).', 'X-Frame-Options: DENY'),
  header('Referrer-Policy', 'Security', 'How much of the URL to send as Referer.', 'Referrer-Policy: strict-origin-when-cross-origin'),
  header('Permissions-Policy', 'Security', 'Which browser features the page and its frames may use.', 'Permissions-Policy: camera=(), geolocation=(self)'),
  header('Cross-Origin-Opener-Policy', 'Security', 'Isolate the window from cross-origin popups.', 'Cross-Origin-Opener-Policy: same-origin'),
  header('Cross-Origin-Embedder-Policy', 'Security', 'Require opt-in for cross-origin resources (needed for SharedArrayBuffer).', 'Cross-Origin-Embedder-Policy: require-corp'),
  header('Cross-Origin-Resource-Policy', 'Security', 'Who may embed this resource.', 'Cross-Origin-Resource-Policy: same-site'),
]

const mime = (key: string, group: string, title: string, ext: string): RefEntry => ({ key, title, detail: ext, group, tags: ext })

export const MIME_TYPES: RefEntry[] = [
  mime('text/plain', 'Text', 'Plain text', '.txt'),
  mime('text/html', 'Text', 'HTML', '.html .htm'),
  mime('text/css', 'Text', 'CSS', '.css'),
  mime('text/javascript', 'Text', 'JavaScript (the current standard type)', '.js .mjs'),
  mime('text/csv', 'Text', 'Comma-separated values', '.csv'),
  mime('text/markdown', 'Text', 'Markdown', '.md .markdown'),
  mime('text/calendar', 'Text', 'iCalendar', '.ics'),
  mime('text/vcard', 'Text', 'vCard contact', '.vcf'),
  mime('text/xml', 'Text', 'XML (readable as text)', '.xml'),
  mime('text/event-stream', 'Text', 'Server-sent events', '(stream)'),
  mime('application/json', 'Data', 'JSON', '.json'),
  mime('application/ld+json', 'Data', 'JSON-LD structured data', '.jsonld'),
  mime('application/manifest+json', 'Data', 'Web app manifest', '.webmanifest'),
  mime('application/problem+json', 'Data', 'API error details (RFC 9457)', '(API)'),
  mime('application/x-ndjson', 'Data', 'Newline-delimited JSON', '.ndjson .jsonl'),
  mime('application/xml', 'Data', 'XML', '.xml'),
  mime('application/yaml', 'Data', 'YAML', '.yaml .yml'),
  mime('application/toml', 'Data', 'TOML', '.toml'),
  mime('application/x-www-form-urlencoded', 'Data', 'HTML form body', '(form)'),
  mime('multipart/form-data', 'Data', 'Form body with files', '(form)'),
  mime('application/graphql-response+json', 'Data', 'GraphQL response', '(API)'),
  mime('application/octet-stream', 'Binary & archives', 'Arbitrary bytes (forces a download)', '.bin'),
  mime('application/pdf', 'Binary & archives', 'PDF document', '.pdf'),
  mime('application/zip', 'Binary & archives', 'ZIP archive', '.zip'),
  mime('application/gzip', 'Binary & archives', 'Gzip', '.gz .tgz'),
  mime('application/x-tar', 'Binary & archives', 'Tar archive', '.tar'),
  mime('application/x-7z-compressed', 'Binary & archives', '7-Zip archive', '.7z'),
  mime('application/vnd.rar', 'Binary & archives', 'RAR archive', '.rar'),
  mime('application/wasm', 'Binary & archives', 'WebAssembly', '.wasm'),
  mime('application/sql', 'Binary & archives', 'SQL', '.sql'),
  mime('application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'Documents', 'Word document', '.docx'),
  mime('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Documents', 'Excel workbook', '.xlsx'),
  mime('application/vnd.openxmlformats-officedocument.presentationml.presentation', 'Documents', 'PowerPoint deck', '.pptx'),
  mime('application/msword', 'Documents', 'Word 97–2003', '.doc'),
  mime('application/vnd.ms-excel', 'Documents', 'Excel 97–2003', '.xls'),
  mime('application/vnd.oasis.opendocument.text', 'Documents', 'OpenDocument text', '.odt'),
  mime('application/rtf', 'Documents', 'Rich Text Format', '.rtf'),
  mime('application/epub+zip', 'Documents', 'EPUB e-book', '.epub'),
  mime('image/png', 'Images', 'PNG', '.png'),
  mime('image/jpeg', 'Images', 'JPEG', '.jpg .jpeg'),
  mime('image/gif', 'Images', 'GIF', '.gif'),
  mime('image/webp', 'Images', 'WebP', '.webp'),
  mime('image/avif', 'Images', 'AVIF', '.avif'),
  mime('image/svg+xml', 'Images', 'SVG', '.svg'),
  mime('image/x-icon', 'Images', 'Icon (favicon)', '.ico'),
  mime('image/heic', 'Images', 'HEIC (iPhone photos)', '.heic'),
  mime('image/tiff', 'Images', 'TIFF', '.tif .tiff'),
  mime('image/bmp', 'Images', 'Bitmap', '.bmp'),
  mime('audio/mpeg', 'Audio & video', 'MP3 audio', '.mp3'),
  mime('audio/ogg', 'Audio & video', 'Ogg audio', '.oga .ogg'),
  mime('audio/wav', 'Audio & video', 'WAV audio', '.wav'),
  mime('audio/aac', 'Audio & video', 'AAC audio', '.aac'),
  mime('audio/flac', 'Audio & video', 'FLAC audio', '.flac'),
  mime('audio/webm', 'Audio & video', 'WebM audio', '.weba'),
  mime('video/mp4', 'Audio & video', 'MP4 video', '.mp4 .m4v'),
  mime('video/webm', 'Audio & video', 'WebM video', '.webm'),
  mime('video/ogg', 'Audio & video', 'Ogg video', '.ogv'),
  mime('video/quicktime', 'Audio & video', 'QuickTime video', '.mov'),
  mime('application/vnd.apple.mpegurl', 'Audio & video', 'HLS playlist', '.m3u8'),
  mime('font/woff2', 'Fonts', 'WOFF2 web font', '.woff2'),
  mime('font/woff', 'Fonts', 'WOFF web font', '.woff'),
  mime('font/ttf', 'Fonts', 'TrueType font', '.ttf'),
  mime('font/otf', 'Fonts', 'OpenType font', '.otf'),
]

export const REFERENCES = {
  status: STATUS_CODES,
  headers: HEADERS,
  mime: MIME_TYPES,
} as const
export type ReferenceId = keyof typeof REFERENCES

/** Entries whose key, title, detail or tags contain every word of the query. */
export function searchReference(entries: RefEntry[], query: string): RefEntry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return entries
  return entries.filter((e) => {
    const hay = `${e.key} ${e.title} ${e.detail} ${e.tags ?? ''} ${e.group}`.toLowerCase()
    return words.every((w) => hay.includes(w))
  })
}

/** Groups in first-seen order. */
export function groupEntries(entries: RefEntry[]): [string, RefEntry[]][] {
  const map = new Map<string, RefEntry[]>()
  for (const e of entries) map.set(e.group, [...(map.get(e.group) ?? []), e])
  return [...map]
}
