export function formatKg(n?: number): string {
  if (n === undefined || n === null || Number.isNaN(n)) return '—'
  return `${n.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} kg`
}

export function formatNumber(n: number, digits = 1): string {
  return n.toLocaleString('fr-FR', { maximumFractionDigits: digits })
}

export function plural(n: number, one: string, many: string = one + 's'): string {
  return `${n.toLocaleString('fr-FR')} ${n > 1 ? many : one}`
}

export function parseDecimal(v: string): number | undefined {
  if (v.trim() === '') return undefined
  const n = Number(v.replace(',', '.'))
  return Number.isFinite(n) ? n : undefined
}

export function repsLabel(min: number, max: number): string {
  return min === max ? `${min}` : `${min}–${max}`
}

export function secondsLabel(sec: number): string {
  if (sec >= 60) {
    const m = Math.floor(sec / 60)
    const s = sec % 60
    return s ? `${m} min ${s}` : `${m} min`
  }
  return `${sec} s`
}
