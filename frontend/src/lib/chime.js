/* A soft temple-bell chime made in the browser (no sound file to download).
   Browsers only play sound after the person has clicked somewhere on the page
   once, so unlockChime() is called on the first click. */
let ctx = null

function audio() {
  if (!ctx) {
    const A = window.AudioContext || window.webkitAudioContext
    if (!A) return null
    ctx = new A()
  }
  return ctx
}

export function unlockChime() {
  const a = audio()
  if (a && a.state === 'suspended') a.resume().catch(() => {})
}

export function playChime(times = 3) {
  const a = audio()
  if (!a) return false
  if (a.state === 'suspended') a.resume().catch(() => {})
  const start = a.currentTime + 0.05
  for (let i = 0; i < times; i++) {
    const t = start + i * 1.1
    ;[[784, 0.5], [1568, 0.18], [2350, 0.08]].forEach(([f, v]) => {
      const o = a.createOscillator(), g = a.createGain()
      o.type = 'sine'; o.frequency.value = f
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(v * 0.6, t + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6)
      o.connect(g); g.connect(a.destination)
      o.start(t); o.stop(t + 1.7)
    })
  }
  return true
}
