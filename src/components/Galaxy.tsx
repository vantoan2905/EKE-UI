import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Pause, Play } from 'lucide-react'
import type { TranslationKey } from '../lib/i18n'
import { animateForeground } from './foreground'

const preferenceKey = 'eke-ops-motion-v1'
const Motion = createContext({ playing: false, toggle: () => {} })

export function useVisualEffects() {
  return useContext(Motion).playing
}

function ripple(event: PointerEvent) {
  if (!event.isPrimary || event.button !== 0 || !(event.target instanceof Element)) return
  const button = event.target.closest('button:enabled')
  if (!button || !button.animate || button.matches('.login-submit')) return
  const { left, top, width, height } = button.getBoundingClientRect()
  const size = Math.hypot(width, height) * 2
  const mask = document.createElement('span')
  const wave = document.createElement('span')
  mask.setAttribute('aria-hidden', 'true')
  mask.className = 'tap-ripple'
  Object.assign(mask.style, {
    left: left + 'px', top: top + 'px', width: width + 'px', height: height + 'px',
    borderRadius: getComputedStyle(button).borderRadius,
  })
  Object.assign(wave.style, {
    width: size + 'px', height: size + 'px',
    left: event.clientX - left - size / 2 + 'px', top: event.clientY - top - size / 2 + 'px',
  })
  mask.append(wave)
  document.body.append(mask)
  const animation = wave.animate([
    { transform: 'scale(0)', opacity: 1 },
    { transform: 'scale(1)', opacity: 0 },
  ], { duration: 520, easing: 'ease-out' })
  animation.onfinish = animation.oncancel = () => mask.remove()
}

export function MotionProvider({ children }: { children: ReactNode }) {
  const [preference, setPreference] = useState(() => {
    try { return localStorage.getItem(preferenceKey) } catch { return null }
  })
  const [reduced, setReduced] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)
  const playing = preference === null ? !reduced : preference === 'on'
  useEffect(() => {
    const query = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    const sync = () => setReduced(query.matches)
    query?.addEventListener('change', sync)
    return () => query?.removeEventListener('change', sync)
  }, [])
  useEffect(() => {
    if (!playing) return
    document.addEventListener('pointerdown', ripple, { passive: true })
    return () => document.removeEventListener('pointerdown', ripple)
  }, [playing])
  function toggle() {
    const next = playing ? 'off' : 'on'
    setPreference(next)
    try { localStorage.setItem(preferenceKey, next) } catch { /* Keep the in-memory preference. */ }
  }
  return <Motion.Provider value={{ playing, toggle }}>{children}</Motion.Provider>
}

export function MotionToggle({ t }: { t: (key: TranslationKey) => string }) {
  const { playing, toggle } = useContext(Motion)
  const label = t(playing ? 'Pause visual effects' : 'Play visual effects')
  const Icon = playing ? Pause : Play
  return <button type="button" className="theme-toggle motion-toggle has-tooltip" onClick={toggle}
    aria-label={label} data-tooltip={label}><Icon size={16}/></button>
}

const stars = Array.from({ length: 54 }, (_, i) => (
  <i key={i} style={{ left: (i * 37.7) % 100 + '%', top: (i * 13.1) % 66 + '%', animationDelay: -i * 1.73 + 's' }}/>
))

export function Galaxy() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const playing = useVisualEffects()
  useEffect(() => {
    if (playing && canvas.current && typeof CanvasRenderingContext2D !== 'undefined') {
      return animateForeground(canvas.current)
    }
  }, [playing])
  return <div className="galaxy" aria-hidden="true" data-motion={playing}>
    {playing && <><div className="sky">{stars}<span/></div><canvas ref={canvas}/></>}
  </div>
}
