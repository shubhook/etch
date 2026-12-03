// Shared motion values. Durations follow sombra.design (100–160ms); the curve
// is a strong ease-out so movement starts at once and settles softly.

export const EASE_OUT = [0.23, 1, 0.32, 1] as const

export const ENTER = { duration: 0.15, ease: EASE_OUT }
export const EXIT = { duration: 0.1, ease: 'easeOut' } as const
