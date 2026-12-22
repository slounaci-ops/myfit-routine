/** Clé de jour locale YYYY-MM-DD */
export function dayKey(d: Date | string | number = new Date()): string {
  const x = new Date(d)
  const y = x.getFullYear()
  const m = String(x.getMonth() + 1).padStart(2, '0')
  const day = String(x.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function fromDayKey(k: string): Date {
  const [y, m, d] = k.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** Lundi = 0 … Dimanche = 6 */
export function weekdayIndex(d: Date): number {
  return (d.getDay() + 6) % 7
}

export function startOfWeek(d: Date = new Date()): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  x.setDate(x.getDate() - weekdayIndex(x))
  return x
}

export function addDays(d: Date, n: number): Date {
  const x = new Date(d)
  x.setDate(x.getDate() + n)
  return x
}

export function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1)
}

export function sameDay(a: Date | string, b: Date | string): boolean {
  return dayKey(a) === dayKey(b)
}

const fmtLong = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const fmtShort = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' })
const fmtDayShort = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })
const fmtMonth = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' })
const fmtMonthShort = new Intl.DateTimeFormat('fr-FR', { month: 'short' })
const fmtTime = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' })

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export const formatLongDate = (d: Date | string) => cap(fmtLong.format(new Date(d)))
export const formatShortDate = (d: Date | string) => fmtShort.format(new Date(d))
export const formatDayShort = (d: Date | string) => cap(fmtDayShort.format(new Date(d)))
export const formatMonth = (d: Date | string) => cap(fmtMonth.format(new Date(d)))
export const formatMonthShort = (d: Date | string) => fmtMonthShort.format(new Date(d))
export const formatTime = (d: Date | string) => fmtTime.format(new Date(d))

export const WEEKDAYS_SHORT = ['L', 'M', 'M', 'J', 'V', 'S', 'D']
export const WEEKDAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche']

/** mm:ss ou h:mm:ss */
export function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  const mm = String(m).padStart(h ? 2 : 1, '0')
  const ss = String(sec).padStart(2, '0')
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}

/** « 1 h 05 » ou « 45 min » */
export function formatDuration(totalSec: number): string {
  const min = Math.round(totalSec / 60)
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`
}

export function greeting(d = new Date()): string {
  const h = d.getHours()
  if (h < 5) return 'Bonne nuit'
  if (h < 12) return 'Bonjour'
  if (h < 18) return 'Bon après-midi'
  return 'Bonsoir'
}
