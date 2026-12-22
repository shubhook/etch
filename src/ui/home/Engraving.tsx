import clsx from 'clsx'
import { useEffect, useRef, useState } from 'react'
import type { ToolId } from '../../core/types.ts'
import { Icon } from '../components/icons.tsx'
import { family, getTool } from '../tools/registry.ts'
import { LINES, SHAPES, SOLID, VERTEX } from './engraving.glsl.ts'

/** How far apart the cut lines are, in CSS pixels. */
const PERIOD = 5.5
const MORPH_MS = 420
/** The resting angle: seen from the upper right. */
const REST = [-0.5, 0.36] as const

/** The shape drawn for a tool; tools behind a tab share their family's. */
function shapeOf(tool: ToolId): number {
  const own = SHAPES.indexOf(tool as (typeof SHAPES)[number])
  return own >= 0 ? own : Math.max(0, SHAPES.indexOf(family(tool)[0]?.id as (typeof SHAPES)[number]))
}

interface Pose {
  from: number
  to: number
  mixed: number
  turn: readonly [number, number]
}

/** Compiles the two passes. Returns null when the browser has no WebGL 2 with float targets. */
function createEngraver(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'low-power' })
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return null
  const program = (fragment: string) => {
    const p = gl.createProgram()
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const s = gl.createShader(type)!
      gl.shaderSource(s, source)
      gl.compileShader(s)
      gl.attachShader(p, s)
    }
    gl.bindAttribLocation(p, 0, 'p')
    gl.linkProgram(p)
    return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null
  }
  const solid = program(SOLID)
  const lines = program(LINES)
  if (!solid || !lines) return null
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  const target = gl.createFramebuffer()
  let textures: WebGLTexture[] = []
  const at = (p: WebGLProgram, name: string) => gl.getUniformLocation(p, name)

  function resize(width: number, height: number) {
    canvas.width = width
    canvas.height = height
    for (const t of textures) gl!.deleteTexture(t)
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, target)
    textures = [0, 1].map((i) => {
      const t = gl!.createTexture()
      gl!.activeTexture(gl!.TEXTURE0 + i)
      gl!.bindTexture(gl!.TEXTURE_2D, t)
      gl!.texStorage2D(gl!.TEXTURE_2D, 1, gl!.RGBA32F, width, height)
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.NEAREST)
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.NEAREST)
      gl!.framebufferTexture2D(gl!.FRAMEBUFFER, gl!.COLOR_ATTACHMENT0 + i, gl!.TEXTURE_2D, t, 0)
      return t
    })
    gl!.drawBuffers([gl!.COLOR_ATTACHMENT0, gl!.COLOR_ATTACHMENT1])
    gl!.viewport(0, 0, width, height)
  }

  function draw({ from, to, mixed, turn }: Pose, dpr: number) {
    const { width, height } = canvas
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, target)
    gl!.useProgram(solid)
    gl!.uniform2f(at(solid!, 'res'), width, height)
    gl!.uniform1i(at(solid!, 'from'), from)
    gl!.uniform1i(at(solid!, 'to'), to)
    gl!.uniform1f(at(solid!, 'mixed'), mixed)
    gl!.uniform2f(at(solid!, 'turn'), turn[0], turn[1])
    gl!.uniform1f(at(solid!, 'period'), (PERIOD * dpr * 2.84) / Math.min(width, height))
    gl!.drawArrays(gl!.TRIANGLES, 0, 3)
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null)
    gl!.useProgram(lines)
    gl!.uniform1i(at(lines!, 'surface'), 0)
    gl!.uniform1i(at(lines!, 'facing'), 1)
    gl!.uniform1f(at(lines!, 'dpr'), dpr)
    gl!.drawArrays(gl!.TRIANGLES, 0, 3)
  }

  return { resize, draw, free: () => gl.getExtension('WEBGL_lose_context')?.loseContext() }
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

/**
 * A tool's object, engraved in white lines. It turns toward the pointer and
 * reshapes when `tool` changes. Nothing is drawn while it rests.
 */
export function Engraving({ tool, className }: { tool: ToolId; className?: string }) {
  const [plain, setPlain] = useState(false)
  const host = useRef<HTMLDivElement>(null)
  const show = useRef<(shape: number) => void>(() => {})
  const first = useRef(shapeOf(tool))

  useEffect(() => {
    const el = host.current
    if (!el) return
    // A canvas keeps its first context, so each mount brings its own canvas.
    const surface = document.createElement('canvas')
    surface.className = 'block size-full'
    el.append(surface)
    const engraver = createEngraver(surface)
    if (!engraver) {
      surface.remove()
      setPlain(true)
      return
    }
    const still = matchMedia('(prefers-reduced-motion: reduce)')
    let dpr = 1
    let frame = 0
    // Pixels per frame. Drops for good once a GPU turns out too slow for it.
    let budget = 2.6e6
    let slow = 0
    let last = 0
    let wanted = first.current
    let turn: [number, number] = [...REST]
    let goal: [number, number] = [...REST]
    const pose = { from: wanted, to: wanted, mixed: 1 }
    let progress = 1

    function tick(now: number) {
      const took = last ? now - last : 16
      const dt = Math.min(48, took)
      last = now
      slow = took > 34 ? slow + 1 : 0
      if (slow > 4 && budget > 1e6) {
        budget = 7e5
        last = 0
        return fit()
      }
      if (still.matches) {
        progress = 1
        pose.to = wanted
        turn = [...REST]
      } else {
        if (progress < 1) progress = Math.min(1, progress + dt / MORPH_MS)
        if (progress === 1 && pose.to !== wanted) {
          pose.from = pose.to
          pose.to = wanted
          progress = 0
        }
        const k = 1 - Math.exp(-dt / 110)
        turn = [turn[0] + (goal[0] - turn[0]) * k, turn[1] + (goal[1] - turn[1]) * k]
      }
      pose.mixed = ease(progress)
      engraver!.draw({ ...pose, turn }, dpr)
      const moving = !still.matches && (progress < 1 || pose.to !== wanted || Math.abs(goal[0] - turn[0]) + Math.abs(goal[1] - turn[1]) > 0.002)
      frame = moving ? requestAnimationFrame(tick) : 0
      if (!moving) last = 0
    }
    const wake = () => {
      frame ||= requestAnimationFrame(tick)
    }
    show.current = (shape) => {
      wanted = shape
      wake()
    }
    function fit() {
      const { width, height } = surface.getBoundingClientRect()
      if (!width || !height) return
      // Twice the size even on plain screens, so the browser smooths the lines
      // as it scales them down. Capped to keep each frame cheap.
      dpr = Math.min(2, Math.sqrt(budget / (width * height)))
      engraver!.resize(Math.round(width * dpr), Math.round(height * dpr))
      cancelAnimationFrame(frame)
      frame = 0
      tick(performance.now())
    }
    const ro = new ResizeObserver(fit)
    ro.observe(surface)
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || still.matches) return
      const r = surface.getBoundingClientRect()
      const x = (e.clientX - r.left - r.width / 2) / innerWidth
      const y = (e.clientY - r.top - r.height / 2) / innerHeight
      goal = [REST[0] + x * 0.7, REST[1] + y * 0.5]
      wake()
    }
    addEventListener('pointermove', onPointer)
    const onLost = () => setPlain(true)
    surface.addEventListener('webglcontextlost', onLost)
    return () => {
      removeEventListener('pointermove', onPointer)
      surface.removeEventListener('webglcontextlost', onLost)
      ro.disconnect()
      cancelAnimationFrame(frame)
      engraver.free()
      surface.remove()
    }
  }, [plain])

  useEffect(() => {
    first.current = shapeOf(tool)
    show.current(first.current)
  }, [tool])

  return (
    <div className={clsx('pointer-events-none', className)} aria-hidden="true">
      {plain ? (
        <span className="flex size-full items-center justify-center text-mute">
          <Icon name={getTool(tool).icon} size={160} />
        </span>
      ) : (
        <div ref={host} className="size-full" />
      )}
    </div>
  )
}
