// Trigger for the hand-drawn burst DoodleLayer draws (components/Doodle.tsx).

export const DOODLE_EVENT = 'etch:doodle'

let lastPointer: { x: number; y: number } | null = null
// The burst appears where the user last pressed, i.e. on the export button.
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', (e) => (lastPointer = { x: e.clientX, y: e.clientY }), true)
}

/** Draws a small burst of strokes where the user last clicked. */
export function doodleBurst() {
  const at = lastPointer ?? { x: innerWidth / 2, y: innerHeight / 2 }
  window.dispatchEvent(new CustomEvent(DOODLE_EVENT, { detail: at }))
}
