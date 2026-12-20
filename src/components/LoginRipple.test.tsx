// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { LoginRipple, loginOrigin } from './LoginRipple'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('uses the visible button center and skips motion when requested', () => {
  const { getByRole } = render(<button>Sign in</button>)
  const button = getByRole('button')
  vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(new DOMRect(150, 300, 200, 40))
  vi.stubGlobal('scrollY', 60)
  expect(loginOrigin(button)).toEqual({ x: 250, y: 320, scroll: 60 })
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  expect(loginOrigin(button)).toBeNull()
})

it('spreads the refraction away from the button and lets it settle', () => {
  const ctx = {
    createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData: vi.fn(),
  }
  vi.stubGlobal('CanvasRenderingContext2D', class {})
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as unknown as CanvasRenderingContext2D)
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,')
  vi.spyOn(performance, 'now').mockReturnValue(0)
  let tick: FrameRequestCallback
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { tick = callback; return 1 })
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
  const finish = vi.fn()
  const { container } = render(<LoginRipple origin={{ x: 200, y: 320, scroll: 0 }} finish={finish}/>)
  const map = container.querySelector('feImage')!
  const displacement = container.querySelector('feDisplacementMap')!
  tick!(350)
  const width = Number(map.getAttribute('width'))
  const strength = Number(displacement.getAttribute('scale'))
  expect(strength).toBeGreaterThan(0)
  expect(Number(map.getAttribute('x')) + width / 2).toBeCloseTo(200)
  expect(Number(map.getAttribute('y')) + Number(map.getAttribute('height')) / 2).toBeCloseTo(320)
  tick!(950)
  expect(Number(map.getAttribute('width'))).toBeGreaterThan(width)
  expect(Number(displacement.getAttribute('scale'))).toBeLessThan(strength)
  expect(finish).not.toHaveBeenCalled()
  tick!(1200)
  expect(finish).toHaveBeenCalledOnce()
})
