/** Son et vibration de fin de récupération. */
let ctx: AudioContext | null = null

/** À appeler lors d'une interaction utilisateur (nécessaire sur iPhone pour autoriser le son). */
export function unlockAudio() {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AC) return
    if (!ctx) ctx = new AC()
    if (ctx.state === 'suspended') void ctx.resume()
    // petit son silencieux pour « débloquer » la sortie audio sur iOS
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    g.gain.value = 0
    o.connect(g).connect(ctx.destination)
    o.start()
    o.stop(ctx.currentTime + 0.01)
  } catch {
    /* ignore */
  }
}

export function chime() {
  try {
    if (!ctx) unlockAudio()
    if (!ctx) return
    const now = ctx.currentTime
    ;[659.25, 880, 1046.5].forEach((f, i) => {
      const o = ctx!.createOscillator()
      const g = ctx!.createGain()
      o.type = 'sine'
      o.frequency.value = f
      const t = now + i * 0.16
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.35, t + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45)
      o.connect(g).connect(ctx!.destination)
      o.start(t)
      o.stop(t + 0.5)
    })
  } catch {
    /* ignore */
  }
}

/** La vibration n'est pas prise en charge par Safari sur iPhone : la fonction ne fait alors rien. */
export function vibrate(pattern: number | number[] = [200, 100, 200]) {
  try {
    if ('vibrate' in navigator) navigator.vibrate(pattern)
  } catch {
    /* ignore */
  }
}

export const canVibrate = typeof navigator !== 'undefined' && 'vibrate' in navigator

/** Garde l'écran allumé pendant la séance (Safari iOS 16.4+, Chrome…) */
let lock: WakeLockSentinel | null = null
export async function keepScreenOn(on: boolean) {
  try {
    if (on && 'wakeLock' in navigator) {
      if (!lock || lock.released) lock = await navigator.wakeLock.request('screen')
    } else if (!on && lock) {
      await lock.release()
      lock = null
    }
  } catch {
    /* refus silencieux */
  }
}
