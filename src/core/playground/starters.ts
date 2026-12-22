// Starter code for the playgrounds' Presets tabs. The first starter of each
// list is the tool's default state.

export interface WebStarter {
  id: string
  name: string
  glyph: string
  html: string
  css: string
  js: string
}

const PAGES: WebStarter[] = [
  {
    id: 'counter',
    name: 'Counter',
    glyph: '+1',
    html: `<main>
  <h1>Clicked <span id="count">0</span> times</h1>
  <button id="add" type="button">Click me</button>
</main>`,
    css: `body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  font-family: system-ui, sans-serif;
  background: #f4f4f3;
  color: #18181a;
}

main {
  text-align: center;
}

button {
  font: inherit;
  padding: 8px 20px;
  border: 0;
  border-radius: 8px;
  background: #2b2b2f;
  color: #fff;
  cursor: pointer;
}

button:active {
  transform: translateY(1px);
}`,
    js: `const count = document.querySelector('#count')
let clicks = 0

document.querySelector('#add').addEventListener('click', () => {
  clicks += 1
  count.textContent = clicks
  console.log('clicks:', clicks)
})`,
  },
  {
    id: 'card',
    name: 'Card',
    glyph: '▭',
    html: `<article class="card">
  <p class="eyebrow">Release notes</p>
  <h2>Version 2.4</h2>
  <p>Faster builds, a smaller bundle and a new settings page.</p>
  <a href="#more">Read more</a>
</article>`,
    css: `body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  font-family: system-ui, sans-serif;
  background: #ececea;
}

.card {
  width: min(320px, 90vw);
  padding: 24px;
  border-radius: 16px;
  background: #fff;
  box-shadow: 0 1px 2px rgb(0 0 0 / 0.06), 0 12px 32px -12px rgb(0 0 0 / 0.2);
}

.eyebrow {
  margin: 0;
  font-size: 12px;
  color: #6a6a66;
}

h2 {
  margin: 4px 0 8px;
}

a {
  color: #2563eb;
}`,
    js: '',
  },
  {
    id: 'canvas',
    name: 'Canvas',
    glyph: '◎',
    html: `<canvas id="c"></canvas>`,
    css: `html, body {
  margin: 0;
  height: 100%;
  background: #111113;
}

canvas {
  display: block;
  width: 100%;
  height: 100%;
}`,
    js: `const canvas = document.querySelector('#c')
const ctx = canvas.getContext('2d')

function resize() {
  canvas.width = canvas.clientWidth * devicePixelRatio
  canvas.height = canvas.clientHeight * devicePixelRatio
}
addEventListener('resize', resize)
resize()

function frame(t) {
  const { width: w, height: h } = canvas
  ctx.fillStyle = 'rgb(17 17 19 / 0.2)'
  ctx.fillRect(0, 0, w, h)
  for (let i = 0; i < 12; i++) {
    const a = t / 1000 + (i * Math.PI) / 6
    const r = Math.min(w, h) / 3
    ctx.beginPath()
    ctx.arc(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a * 1.5) * r, 6 * devicePixelRatio, 0, Math.PI * 2)
    ctx.fillStyle = \`hsl(\${i * 30} 80% 60%)\`
    ctx.fill()
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)`,
  },
  {
    id: 'blank',
    name: 'Blank',
    glyph: '∅',
    html: '',
    css: '',
    js: '',
  },
]

const STYLES: Omit<WebStarter, 'js'>[] = [
  {
    id: 'flex',
    name: 'Flexbox',
    glyph: '⇥',
    css: `.row {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  padding: 16px;
  border-radius: 12px;
  background: #f4f4f3;
}

.item {
  flex: 1;
  padding: 16px;
  border-radius: 8px;
  background: #2b2b2f;
  color: #fff;
  text-align: center;
}

.item.wide {
  flex: 2;
}

body {
  margin: 24px;
  font-family: system-ui, sans-serif;
}`,
    html: `<div class="row">
  <div class="item">One</div>
  <div class="item wide">Two</div>
  <div class="item">Three</div>
</div>`,
  },
  {
    id: 'grid',
    name: 'Grid',
    glyph: '▦',
    css: `.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  gap: 12px;
}

.grid > div {
  aspect-ratio: 1;
  display: grid;
  place-items: center;
  border-radius: 12px;
  background: #e2e2df;
  font-weight: 600;
}

.grid > .big {
  grid-column: span 2;
  grid-row: span 2;
  background: #2b2b2f;
  color: #fff;
}

body {
  margin: 24px;
  font-family: system-ui, sans-serif;
}`,
    html: `<div class="grid">
  <div class="big">1</div>
  <div>2</div>
  <div>3</div>
  <div>4</div>
  <div>5</div>
  <div>6</div>
  <div>7</div>
</div>`,
  },
  {
    id: 'animation',
    name: 'Animation',
    glyph: '↻',
    css: `.loader {
  display: flex;
  gap: 8px;
}

.loader span {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: #2b2b2f;
  animation: bounce 900ms cubic-bezier(0.77, 0, 0.175, 1) infinite;
}

.loader span:nth-child(2) { animation-delay: 150ms; }
.loader span:nth-child(3) { animation-delay: 300ms; }

@keyframes bounce {
  0%, 100% { transform: translateY(0); opacity: 0.4; }
  50% { transform: translateY(-12px); opacity: 1; }
}

@media (prefers-reduced-motion: reduce) {
  .loader span { animation: none; }
}

body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
}`,
    html: `<div class="loader" role="status" aria-label="Loading">
  <span></span>
  <span></span>
  <span></span>
</div>`,
  },
  {
    id: 'blank',
    name: 'Blank',
    glyph: '∅',
    css: '',
    html: '',
  },
]

const SCRIPTS: Pick<WebStarter, 'id' | 'name' | 'glyph' | 'js'>[] = [
  {
    id: 'basics',
    name: 'Basics',
    glyph: 'JS',
    js: `const users = [
  { name: 'Ada', age: 36 },
  { name: 'Grace', age: 45 },
  { name: 'Linus', age: 28 },
]

const adults = users.filter((u) => u.age > 30)
console.log(adults)
console.log('Average age:', users.reduce((sum, u) => sum + u.age, 0) / users.length)

const byName = new Map(users.map((u) => [u.name, u]))
console.log(byName.get('Grace'))`,
  },
  {
    id: 'async',
    name: 'Async',
    glyph: '⏱',
    js: `const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function main() {
  console.time('steps')
  for (const step of ['parse', 'build', 'write']) {
    await wait(300)
    console.log('done:', step)
  }
  console.timeEnd('steps')
}

main()`,
  },
  {
    id: 'classes',
    name: 'Classes',
    glyph: '{}',
    js: `class Stack {
  #items = []

  push(item) {
    this.#items.push(item)
    return this
  }

  pop() {
    if (!this.#items.length) throw new Error('Stack is empty')
    return this.#items.pop()
  }

  get size() {
    return this.#items.length
  }
}

const stack = new Stack().push(1).push(2)
console.log(stack.pop(), stack.size)
stack.pop()
stack.pop()`,
  },
  {
    id: 'dom',
    name: 'DOM',
    glyph: '</>',
    js: `// This draws into the page above the console ("Show page").
document.body.style.font = '16px system-ui, sans-serif'

const list = document.createElement('ul')
for (const fruit of ['Apple', 'Pear', 'Fig']) {
  const li = document.createElement('li')
  li.textContent = fruit
  list.append(li)
}
document.body.append(list)

console.log(list, list.children.length)`,
  },
  {
    id: 'blank',
    name: 'Blank',
    glyph: '∅',
    js: '',
  },
]

/** Pages first, then CSS-only and script-only starters. */
export const WEB_STARTERS: WebStarter[] = [
  ...PAGES.filter((s) => s.id !== 'blank'),
  ...STYLES.filter((s) => s.id !== 'blank').map((s) => ({ ...s, js: '' })),
  ...SCRIPTS.filter((s) => s.id !== 'blank').map((s) => ({ ...s, html: '', css: '' })),
  ...PAGES.filter((s) => s.id === 'blank'),
]
