// Shared motion values. Short ease-out only, matched to sombra.design
// (100–160ms, ease-out or cubic-bezier(.215,.61,.355,1)).

export const EASE_OUT = [0.215, 0.61, 0.355, 1] as const

export const ENTER = { duration: 0.15, ease: EASE_OUT }
export const EXIT = { duration: 0.1, ease: 'easeOut' } as const
