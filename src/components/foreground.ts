// Keep the drifting embers and touch ripples in the foreground.
export function animateForeground(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')
  const scene = canvas.parentElement?.parentElement
  if (!ctx || !scene) return
  let width = 0
  let height = 0
  let frame = 0
  let last = 0
  const waves: { x: number; y: number; start: number }[] = []

  const resize = () => {
    const ratio = Math.min(2, window.devicePixelRatio)
    width = canvas.clientWidth
    height = canvas.clientHeight
    canvas.width = width * ratio
    canvas.height = height * ratio
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    cancelAnimationFrame(frame)
    if (width && height) frame = requestAnimationFrame(draw)
  }

  function addWave(x: number, y: number, start: number) {
    if (waves.length >= 5) waves.shift()
    waves.push({ x, y, start })
  }

  function touch(event: PointerEvent) {
    if (!event.isPrimary || event.button !== 0 || !(event.target instanceof Element)) return
    if (event.target.closest('button, a, form, input, select, textarea, .login-card')) return
    const rect = canvas.getBoundingClientRect()
    if (event.clientX > rect.right) return
    addWave(event.clientX - rect.left, Math.max(height * .32, event.clientY - rect.top), performance.now())
  }

  const draw = (time: number) => {
    frame = requestAnimationFrame(draw)
    if (time - last < 1000 / 30) return
    last = time
    ctx.clearRect(0, 0, width, height)
    ctx.fillStyle = '#c0c0c0'
    for (let i = 0; i < 52; i++) {
      const speed = .55 + (i * .618) % 1
      const rise = (i * .371 + time * speed / 12500) % 1
      const x = width * ((i * .618) % 1) + Math.sin(i + rise * 5) * 13
      ctx.globalAlpha = Math.sin(Math.PI * rise) * .52
      ctx.fillRect(x, (1 - rise) * height, 1.3 * speed, 1.3 * speed)
    }
    while (waves.length && time - waves[0].start > 4900) waves.shift()
    for (const wave of waves) {
      for (let i = 0; i < 4; i++) {
        const age = (time - wave.start - i * 340) / 3800
        if (age <= 0 || age >= 1) continue
        const radius = Math.sqrt(age) * Math.min(235, width * .35, height * 1.4)
        ctx.globalAlpha = .64 * (1 - age) ** 2
        ctx.beginPath()
        ctx.ellipse(wave.x, wave.y, radius, radius * .17, 0, 0, Math.PI * 2)
        ctx.lineWidth = 2.5
        ctx.strokeStyle = '#222222'
        ctx.stroke()
        ctx.lineWidth = 1
        ctx.strokeStyle = '#cacaca'
        ctx.stroke()
      }
    }
  }

  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  scene.addEventListener('pointerdown', touch, { passive: true })
  return () => {
    cancelAnimationFrame(frame)
    observer.disconnect()
    scene.removeEventListener('pointerdown', touch)
  }
}
