import { useLayoutEffect, useRef } from 'react'

// The red and green channels encode the horizontal and vertical refraction
// of the ripples. Blue carries the glint at each crest.
function waterMap() {
  const canvas = document.createElement('canvas')
  const size = 192
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const pixels = ctx.createImageData(size, size)
  for (let i = 0; i < size * size; i++) {
    const x = (i % size + .5) * 2 / size - 1
    const y = (Math.floor(i / size) + .5) * 2 / size - 1
    const distance = Math.hypot(x, y)
    const offset = i * 4
    pixels.data[offset] = pixels.data[offset + 1] = 128
    pixels.data[offset + 3] = 255
    if (distance >= 1) continue
    const phase = distance + .018 * Math.sin(8 * y + 3 * x) * Math.sin(6 * x)
    const falloff = (phase - .74) / .19
    const envelope = Math.exp(-falloff * falloff) * Math.min(1, (1 - distance) * 14)
    const slope = Math.sin(phase * 40) * envelope * 126 / distance
    pixels.data[offset] += x * slope
    pixels.data[offset + 1] += y * slope
    pixels.data[offset + 2] = 255 * envelope * Math.max(0, Math.cos(phase * 40)) ** 4
  }
  ctx.putImageData(pixels, 0, 0)
  return canvas.toDataURL()
}

export type RippleOrigin = { x: number; y: number; scroll: number }

export function loginOrigin(button: HTMLElement): RippleOrigin | null {
  if (!button.isConnected || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return null
  const rect = button.getBoundingClientRect()
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, scroll: window.scrollY }
}

export function LoginRipple({ origin, finish }: { origin: RippleOrigin; finish: (value: null) => void }) {
  const image = useRef<SVGFEImageElement>(null)
  const displacement = useRef<SVGFEDisplacementMapElement>(null)

  useLayoutEffect(() => {
    const wave = image.current!
    const surface = displacement.current!
    const map = typeof CanvasRenderingContext2D !== 'undefined' && waterMap()
    if (!map || typeof requestAnimationFrame !== 'function') {
      finish(null)
      return
    }
    wave.setAttribute('href', map)
    const { x, y } = origin
    const stretch = 1.22
    const reach = Math.hypot(Math.max(x, innerWidth - x) / stretch, Math.max(y, innerHeight - y))
    const amplitude = Math.min(21, innerWidth * .034)
    const start = performance.now()
    let frame = 0
    function tick(now: number) {
      const progress = Math.max(0, (now - start) / 1200)
      if (progress >= 1) {
        finish(null)
        return
      }
      const radius = 1.55 * reach * (1 - (1 - progress) ** 1.35)
      wave.setAttribute('x', String(x - radius * stretch))
      wave.setAttribute('y', String(y - radius))
      wave.setAttribute('width', String(radius * stretch * 2))
      wave.setAttribute('height', String(radius * 2))
      // Limit the slope near the impact point so small ripples never fold the text.
      const strength = Math.min(amplitude, radius * .04) * (1 - progress)
      surface.setAttribute('scale', String(strength))
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [origin, finish])

  return <svg className="login-water" width="0" height="0" aria-hidden="true">
    <filter id="login-water" colorInterpolationFilters="sRGB" x="0" y="0" width="100%" height="100%">
      <feFlood floodColor="#808080" result="still"/>
      <feImage ref={image} preserveAspectRatio="none" result="wave"/>
      <feMerge result="surface"><feMergeNode in="still"/><feMergeNode in="wave"/></feMerge>
      <feDisplacementMap ref={displacement} in="SourceGraphic" in2="surface" scale="0" xChannelSelector="R" yChannelSelector="G" result="refracted"/>
      <feColorMatrix in="wave" result="glints" values="
        0 0 0 0 1
        0 0 0 0 .75
        0 0 0 0 .42
        0 0 .18 0 0"/>
      <feComposite in="refracted" in2="SourceGraphic" operator="over" result="water"/>
      <feBlend in="water" in2="glints" mode="screen"/>
    </filter>
  </svg>
}
