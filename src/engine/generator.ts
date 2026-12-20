import { ALWAYS_AVAILABLE, EQUIPMENT } from '../data/equipment'
import { EXERCISES, exerciseEquipment, getExercise } from '../data/exercises'
import type { DayGoal } from '../data/goals'
import { MUSCLES, MUSCLE_SIZE } from '../data/muscles'
import type { EquipmentId, Exercise, Level, MuscleId } from '../data/types'
import type {
  CompletedSession,
  Energy,
  Intensity,
  Phase,
  PlanItem,
  SessionPlan,
  SessionType,
} from '../db/models'
import { muscleFatigue, type MuscleMap } from './recovery'

export const DURATIONS = [15, 20, 30, 45, 60, 75, 90] as const

export const SESSION_TYPES: { id: SessionType; label: string; description: string }[] = [
  { id: 'full_body', label: 'Full body', description: 'Tout le corps, équilibré' },
  { id: 'haut', label: 'Haut du corps', description: 'Dos, poitrine, épaules, bras' },
  { id: 'bas', label: 'Bas du corps', description: 'Cuisses, fessiers, mollets' },
  { id: 'fessiers_jambes', label: 'Fessiers & jambes', description: 'Focus fessiers' },
  { id: 'dos_posture', label: 'Dos & posture', description: 'Se tenir droite, soulager le dos' },
  { id: 'abdos', label: 'Abdos & gainage', description: 'Sangle abdominale' },
  { id: 'cardio', label: 'Cardio', description: 'Endurance et souffle' },
  { id: 'renforcement', label: 'Renforcement musculaire', description: 'Force, tout le corps' },
  { id: 'mobilite', label: 'Mobilité & étirements', description: 'Souplesse et détente' },
  { id: 'douce', label: 'Séance douce', description: 'Reprise ou jour de fatigue' },
  { id: 'personnalisee', label: 'Personnalisée', description: 'Selon les zones choisies' },
]

export const SESSION_TYPE_LABEL = Object.fromEntries(SESSION_TYPES.map((t) => [t.id, t.label])) as Record<SessionType, string>

export const TYPE_ZONES: Record<SessionType, MuscleId[]> = {
  full_body: ['quadriceps', 'fessiers', 'dos', 'pectoraux', 'epaules', 'ischios', 'abdominaux'],
  haut: ['dos', 'pectoraux', 'epaules', 'biceps', 'triceps'],
  bas: ['quadriceps', 'fessiers', 'ischios', 'mollets', 'abducteurs', 'adducteurs'],
  fessiers_jambes: ['fessiers', 'abducteurs', 'quadriceps', 'ischios'],
  dos_posture: ['dos', 'epaules', 'lombaires', 'abdominaux'],
  abdos: ['abdominaux', 'obliques', 'lombaires'],
  cardio: ['quadriceps', 'fessiers'],
  renforcement: ['quadriceps', 'fessiers', 'dos', 'pectoraux', 'epaules', 'ischios', 'abdominaux'],
  mobilite: ['dos', 'lombaires', 'fessiers', 'ischios', 'pectoraux', 'quadriceps'],
  douce: ['fessiers', 'dos', 'quadriceps', 'abdominaux', 'epaules'],
  personnalisee: [],
}

export interface GenInput {
  durationMin: number
  type: SessionType
  zones: MuscleId[]
  dayGoal: DayGoal
  energy: Energy
  intensity: Intensity
  equipment: EquipmentId[]
}

export interface GenContext {
  level: Level
  avoided?: string[]
  liked?: string[]
  history?: CompletedSession[]
  now?: Date
  random?: () => number
  /** Exercices à éviter lors d'une régénération */
  exclude?: string[]
  /** Volume ajouté/retiré par le planificateur (ex. semaine allégée = -1) */
  setsDelta?: number
  /** Zones prioritaires du profil */
  priority?: MuscleId[]
}

const WARMUP_MIN: Record<number, number> = { 15: 3, 20: 4, 30: 5, 45: 6, 60: 7, 75: 8, 90: 10 }
const COOLDOWN_MIN: Record<number, number> = { 15: 2, 20: 3, 30: 4, 45: 5, 60: 6, 75: 7, 90: 8 }

function nearestKey(table: Record<number, number>, d: number): number {
  const keys = Object.keys(table).map(Number)
  let best = keys[0]
  for (const k of keys) if (Math.abs(k - d) < Math.abs(best - d)) best = k
  return table[best]
}

export function uidItem(): string {
  return Math.random().toString(36).slice(2, 10)
}

export function isAvailable(ex: Exercise, equipment: EquipmentId[]): boolean {
  const set = new Set<EquipmentId>([...equipment, ...ALWAYS_AVAILABLE])
  return exerciseEquipment(ex).every((e) => set.has(e))
}

function maxDifficulty(level: Level): number {
  return level === 'debutant' ? 2 : 3
}

/** Prescription (séries, répétitions, repos) selon l'objectif, l'intensité, le niveau et l'énergie */
export function prescribe(
  ex: Exercise,
  o: { dayGoal: DayGoal; intensity: Intensity; level: Level; energy: Energy; setsDelta?: number },
): Pick<PlanItem, 'sets' | 'repsMin' | 'repsMax' | 'timeSec' | 'restSec'> {
  if (ex.timeBased) {
    if (ex.category === 'gainage') {
      const base = o.level === 'debutant' ? 20 : o.level === 'avance' ? 40 : 30
      const t = Math.round((base * (o.intensity === 'douce' ? 0.8 : o.intensity === 'soutenue' ? 1.2 : 1)) / 5) * 5
      const sets = clamp(3 + (o.energy === 1 ? -1 : 0) + (o.setsDelta ?? 0), 2, 4)
      return { sets, repsMin: 1, repsMax: 1, timeSec: t, restSec: 40 }
    }
    return { sets: 1, repsMin: 1, repsMax: 1, timeSec: ex.defaultTimeSec ?? 60, restSec: 0 }
  }

  let sets = 3
  let repsMin = 12
  let repsMax = 15
  let rest = 60
  switch (o.dayGoal) {
    case 'force':
      repsMin = 8; repsMax = 12; rest = 90
      break
    case 'endurance':
      sets = 2; repsMin = 15; repsMax = 20; rest = 45
      break
    case 'mobilite':
    case 'detente':
      sets = 2; repsMin = 10; repsMax = 12; rest = 60
      break
    default:
      break
  }
  if (ex.category === 'gainage') {
    repsMin = Math.max(repsMin, 10); repsMax = Math.max(repsMax, 15); rest = Math.min(rest, 45)
  }
  if (o.intensity === 'douce') { sets -= 1; rest += 15 }
  if (o.intensity === 'soutenue' && ex.compound) sets += 1
  if (o.energy === 1) sets -= 1
  if (o.level === 'debutant') {
    sets = Math.min(sets, 3)
    rest += 15
    if (repsMin < 10) { repsMin = 10; repsMax = 12 }
  }
  if (!ex.compound) { sets = Math.min(sets, 3); rest -= 15 }
  if (o.level === 'avance' && ex.compound && o.dayGoal === 'force') rest += 15
  sets += o.setsDelta ?? 0
  return { sets: clamp(sets, 2, 4), repsMin, repsMax, restSec: clamp(rest, 45, 120) }
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n))
}

/** Durée estimée d'un exercice en minutes */
export function estimateMinutes(ex: Exercise, p: Pick<PlanItem, 'sets' | 'repsMin' | 'repsMax' | 'timeSec' | 'restSec'>): number {
  const sides = ex.unilateral ? 2 : 1
  const work = p.timeSec ? p.timeSec * (ex.category === 'gainage' ? sides : 1) : ((p.repsMin + p.repsMax) / 2) * 3.5 * sides
  const setup = ex.category === 'cardio' || ex.category === 'etirement' || ex.category === 'echauffement' ? 15 : EQUIPMENT[ex.equipment].kind === 'sans_materiel' ? 20 : 50
  const total = p.sets * work + Math.max(0, p.sets - 1) * p.restSec + setup
  return Math.max(0.5, Math.round((total / 60) * 2) / 2)
}

function makeItem(ex: Exercise, phase: Phase, p: ReturnType<typeof prescribe>, note?: string): PlanItem {
  return { uid: uidItem(), exerciseId: ex.id, phase, ...p, estMin: estimateMinutes(ex, p), note }
}

function timedItem(ex: Exercise, phase: Phase, minutes: number, note?: string): PlanItem {
  const timeSec = Math.round(minutes * 60)
  return { uid: uidItem(), exerciseId: ex.id, phase, sets: 1, repsMin: 1, repsMax: 1, timeSec, restSec: 0, estMin: Math.round(minutes * 2) / 2, note }
}

function pickRandom<T>(arr: T[], rnd: () => number): T | undefined {
  if (!arr.length) return undefined
  return arr[Math.floor(rnd() * arr.length)]
}

// ———————————————————————————— Échauffement / cardio / retour au calme

const LOWER: MuscleId[] = ['quadriceps', 'fessiers', 'ischios', 'mollets', 'adducteurs', 'abducteurs']
const UPPER: MuscleId[] = ['pectoraux', 'dos', 'epaules', 'biceps', 'triceps']

function cardioMachines(equipment: EquipmentId[], opts: { lowImpact: boolean; level: Level }): Exercise[] {
  return EXERCISES.filter(
    (e) =>
      e.category === 'cardio' &&
      isAvailable(e, equipment) &&
      (!opts.lowImpact || e.lowImpact) &&
      !(opts.level === 'debutant' && e.id === 'tapis_course'),
  )
}

function buildWarmup(minutes: number, zones: MuscleId[], input: GenInput, ctx: GenContext, rnd: () => number): PlanItem[] {
  const items: PlanItem[] = []
  const lowerFocus = zones.filter((z) => LOWER.includes(z)).length >= zones.length / 2
  const specific = getExercise(
    input.type === 'mobilite' ? 'chat_vache' : lowerFocus ? 'activation_fessiers' : zones.some((z) => z === 'dos' || z === 'lombaires') ? 'chat_vache' : 'mobilite_articulaire',
  )!
  const avoided = new Set(ctx.avoided ?? [])
  if (minutes <= 4 || input.type === 'mobilite') {
    const mob = getExercise('mobilite_articulaire')!
    items.push(timedItem(mob, 'echauffement', 2, 'Mouvements doux pour réveiller les articulations'))
    if (minutes - 2 >= 1.5 && specific.id !== mob.id) items.push(timedItem(specific, 'echauffement', minutes - 2))
    return items
  }
  const machines = cardioMachines(input.equipment, { lowImpact: true, level: ctx.level }).filter((e) => !avoided.has(e.id))
  // Préférence : rameur pour le haut du corps, elliptique/vélo/marche pour le reste
  const upperFocus = zones.filter((z) => UPPER.includes(z)).length > zones.length / 2
  const preferred = machines.filter((m) => (upperFocus ? m.id === 'rameur' || m.id === 'elliptique' : m.id !== 'rameur'))
  const cardio = pickRandom(preferred.length ? preferred : machines, rnd)
  if (cardio) {
    items.push(timedItem(cardio, 'echauffement', minutes - 2, 'Rythme progressif et léger : vous devez pouvoir parler facilement'))
    items.push(timedItem(specific, 'echauffement', 2))
  } else {
    items.push(timedItem(getExercise('mobilite_articulaire')!, 'echauffement', Math.min(3, minutes)))
    if (minutes > 3) items.push(timedItem(specific, 'echauffement', minutes - 3))
  }
  return items
}

function buildCardio(minutes: number, input: GenInput, ctx: GenContext, rnd: () => number, used: Set<string>): PlanItem[] {
  if (minutes < 5) return []
  const lowImpact = input.intensity === 'douce' || input.energy === 1 || input.type === 'douce' || input.dayGoal === 'detente'
  const avoided = new Set(ctx.avoided ?? [])
  let pool = cardioMachines(input.equipment, { lowImpact, level: ctx.level }).filter((e) => !avoided.has(e.id))
  if (!pool.length) pool = cardioMachines(input.equipment, { lowImpact: false, level: ctx.level })
  if (!pool.length) return []
  const blocks = minutes >= 36 ? 3 : minutes >= 20 ? 2 : 1
  const per = Math.round((minutes / blocks) * 2) / 2
  const items: PlanItem[] = []
  const effort =
    input.intensity === 'soutenue'
      ? 'Effort soutenu : vous pouvez dire quelques mots, mais pas tenir une conversation'
      : input.intensity === 'douce'
        ? 'Effort léger : respiration aisée'
        : 'Effort modéré : vous pouvez parler, mais pas chanter'
  const fresh = pool.filter((p) => !used.has(p.id))
  const candidates = [...(fresh.length ? fresh : pool)]
  for (let i = 0; i < blocks; i++) {
    const remaining = candidates.filter((c) => !items.some((it) => it.exerciseId === c.id))
    const ex = pickRandom(remaining.length ? remaining : candidates, rnd)!
    items.push(timedItem(ex, 'cardio', per, effort))
    used.add(ex.id)
  }
  return items
}

function buildCooldown(minutes: number, zones: MuscleId[], ctx: GenContext, rnd: () => number): PlanItem[] {
  const avoided = new Set(ctx.avoided ?? [])
  const stretches = EXERCISES.filter((e) => e.category === 'etirement' && e.id !== 'respiration_retour_calme' && !avoided.has(e.id))
  const scored = stretches
    .map((s) => ({ s, score: s.primary.filter((m) => zones.includes(m)).length * 3 + s.secondary.filter((m) => zones.includes(m)).length + rnd() }))
    .sort((a, b) => b.score - a.score)
  const items: PlanItem[] = []
  let left = minutes
  const breathing = getExercise('respiration_retour_calme')!
  const reserveBreath = minutes >= 5 ? 1.5 : 0
  left -= reserveBreath
  for (const { s } of scored) {
    const m = (s.defaultTimeSec ?? 60) / 60
    if (m > left + 0.25) continue
    items.push(timedItem(s, 'retour', m))
    left -= m
    if (left < 0.75) break
  }
  if (reserveBreath) items.push(timedItem(breathing, 'retour', reserveBreath))
  return items
}

// ———————————————————————————— Exercices principaux

interface Selection {
  ex: Exercise
  item: PlanItem
}

function scoreCandidate(
  ex: Exercise,
  zone: MuscleId,
  zones: MuscleId[],
  chosen: Selection[],
  fatigue: MuscleMap,
  ctx: GenContext,
  input: GenInput,
  rnd: () => number,
): number {
  let s = 0
  if (ex.primary.includes(zone)) s += 10
  else if (ex.secondary.includes(zone)) s += 2
  else return -Infinity
  for (const m of ex.primary) if (m !== zone && zones.includes(m)) s += 2.5
  for (const m of ex.secondary) if (zones.includes(m)) s += 0.8
  if (ctx.liked?.includes(ex.id)) s += 4
  if (ctx.exclude?.includes(ex.id)) s -= 9
  if (ex.compound && chosen.length < 3) s += 2
  if (ctx.level === 'debutant') {
    if (ex.difficulty === 2) s -= 2.5
    if (EQUIPMENT[ex.equipment].kind === 'machine_guidee') s += 2
  }
  if (ctx.level === 'avance' && ex.difficulty === 1 && EQUIPMENT[ex.equipment].kind === 'sans_materiel') s -= 2
  if (ex.difficulty === 3 && ctx.level !== 'avance') s -= 3
  if (input.intensity === 'douce' || input.type === 'douce') {
    if (ex.difficulty > 1) s -= 3
    if (ex.lowImpact || EQUIPMENT[ex.equipment].kind === 'machine_guidee') s += 1.5
  }
  // Récupération : on évite les muscles encore fatigués
  for (const m of ex.primary) s -= 7 * fatigue[m]
  for (const m of ex.secondary) s -= 2 * fatigue[m]
  // Variété
  if (chosen.some((c) => c.ex.equipment === ex.equipment)) s -= 3
  if (chosen.some((c) => c.ex.pattern === ex.pattern)) s -= 4
  s += rnd() * 3
  return s
}

function zoneWeights(zones: MuscleId[], priority: MuscleId[]): Map<MuscleId, number> {
  const w = new Map<MuscleId, number>()
  zones.forEach((z, i) => {
    const size = MUSCLE_SIZE[z] === 'grand' ? 1.4 : MUSCLE_SIZE[z] === 'moyen' ? 1.1 : 0.8
    const order = 1 + Math.max(0, (zones.length - i) * 0.05)
    w.set(z, size * order * (priority.includes(z) ? 1.3 : 1))
  })
  return w
}

function selectMain(
  minutes: number,
  zones: MuscleId[],
  input: GenInput,
  ctx: GenContext,
  fatigue: MuscleMap,
  rnd: () => number,
  priority: MuscleId[],
): Selection[] {
  const avoided = new Set(ctx.avoided ?? [])
  const maxDiff = maxDifficulty(ctx.level)
  const allowGainage = zones.some((z) => ['abdominaux', 'obliques', 'lombaires'].includes(z))
  const pool = EXERCISES.filter(
    (e) =>
      (e.category === 'force' || (e.category === 'gainage' && allowGainage)) &&
      isAvailable(e, input.equipment) &&
      !avoided.has(e.id) &&
      e.difficulty <= maxDiff,
  )
  const weights = zoneWeights(zones, priority)
  const coverage = new Map<MuscleId, number>(zones.map((z) => [z, 0]))
  const chosen: Selection[] = []
  let left = minutes
  const maxCount = Math.max(2, Math.min(10, Math.round(minutes / 5)))

  while (left > 2.5 && chosen.length < maxCount) {
    // Zone la moins couverte relativement à son poids
    const zone = [...coverage.entries()].sort((a, b) => a[1] / weights.get(a[0])! - b[1] / weights.get(b[0])!)[0]?.[0]
    if (!zone) break
    const candidates = pool
      .filter((e) => !chosen.some((c) => c.ex.id === e.id))
      .map((e) => ({ e, s: scoreCandidate(e, zone, zones, chosen, fatigue, ctx, input, rnd) }))
      .filter((c) => c.s > -Infinity)
      .sort((a, b) => b.s - a.s)
    let picked: Selection | undefined
    for (const { e } of candidates.slice(0, 6)) {
      const p = prescribe(e, { ...input, level: ctx.level, setsDelta: ctx.setsDelta })
      // Muscle encore fatigué : volume réduit
      if (e.primary.some((m) => fatigue[m] > 0.6)) p.sets = Math.max(2, p.sets - 1)
      const item = makeItem(e, 'principal', p)
      if (item.estMin <= left + 1) {
        picked = { ex: e, item }
        break
      }
    }
    if (!picked) {
      // plus de place pour cette zone : on la retire
      coverage.delete(zone)
      if (!coverage.size) break
      continue
    }
    chosen.push(picked)
    left -= picked.item.estMin
    for (const m of picked.ex.primary) if (coverage.has(m)) coverage.set(m, coverage.get(m)! + 1)
    for (const m of picked.ex.secondary) if (coverage.has(m)) coverage.set(m, coverage.get(m)! + 0.4)
  }
  return orderMain(chosen)
}

/** Polyarticulaires d'abord, isolation ensuite, gainage en dernier */
export function orderMain<T extends { ex: Exercise }>(list: T[]): T[] {
  const rank = (e: Exercise) => (e.category === 'gainage' ? 3 : e.compound ? (e.primary.some((m) => MUSCLE_SIZE[m] === 'grand') ? 0 : 1) : 2)
  return [...list].sort((a, b) => rank(a.ex) - rank(b.ex))
}

function selectMobilityMain(minutes: number, zones: MuscleId[], ctx: GenContext, rnd: () => number): PlanItem[] {
  const avoided = new Set(ctx.avoided ?? [])
  const gentle = ['dead_bug', 'bird_dog', 'pont_fessier', 'planche']
  const pool = EXERCISES.filter(
    (e) => (e.category === 'etirement' || e.category === 'echauffement' || gentle.includes(e.id)) && !avoided.has(e.id) && e.id !== 'mobilite_articulaire',
  )
  const scored = pool
    .map((e) => ({ e, s: e.primary.filter((m) => zones.includes(m)).length * 2 + e.secondary.filter((m) => zones.includes(m)).length * 0.5 + rnd() * 2 }))
    .sort((a, b) => b.s - a.s)
  const items: PlanItem[] = []
  let left = minutes
  for (const { e } of scored) {
    if (left < 1) break
    if (gentle.includes(e.id)) {
      const p = prescribe(e, { dayGoal: 'mobilite', intensity: 'douce', level: ctx.level, energy: 2 })
      const it = makeItem(e, 'principal', p)
      if (it.estMin > left) continue
      items.push(it)
      left -= it.estMin
    } else {
      const m = Math.min(left, ((e.defaultTimeSec ?? 60) / 60) * (e.unilateral ? 1.5 : 1.25))
      items.push(timedItem(e, 'principal', Math.round(m * 2) / 2))
      left -= Math.round(m * 2) / 2
    }
  }
  // Séance longue : on répète les étirements (2e passage) pour remplir le temps
  let guard = 0
  while (left >= 1 && items.length && guard++ < 50) {
    const it = items[guard % items.length]
    if (!it.timeSec || it.sets >= 3) continue
    const add = Math.round((it.timeSec / 60) * 2) / 2 || 0.5
    if (add > left + 0.25) continue
    it.sets += 1
    it.estMin = Math.round((it.estMin + add) * 2) / 2
    left -= add
  }
  return items
}

// ———————————————————————————— API principale

export function resolveZones(input: Pick<GenInput, 'type' | 'zones'>): MuscleId[] {
  if (input.zones.length) return input.zones
  const z = TYPE_ZONES[input.type]
  return z.length ? z : TYPE_ZONES.full_body
}

export function sessionTitle(type: SessionType, zones: MuscleId[]): string {
  if (type !== 'personnalisee') return SESSION_TYPE_LABEL[type]
  if (!zones.length) return 'Séance personnalisée'
  const names = zones.slice(0, 3).map((z) => MUSCLES[z].label)
  return names.join(', ').replace(/, ([^,]*)$/, ' & $1') + (zones.length > 3 ? '…' : '')
}

export function generateSession(input: GenInput, ctx: GenContext): SessionPlan {
  const rnd = ctx.random ?? Math.random
  const d = input.durationMin
  const zones = resolveZones(input)
  const history = ctx.history ?? []
  const fatigue = muscleFatigue(history, ctx.now ?? new Date())
  const notes: string[] = []

  const tired = zones.filter((z) => fatigue[z] > 0.6)
  if (tired.length && input.type !== 'mobilite' && input.type !== 'cardio') {
    notes.push(
      `${tired.map((z) => MUSCLES[z].label).join(', ')} ${tired.length > 1 ? 'ont' : 'a'} été bien sollicité${tired.length > 1 ? 's' : ''} récemment : le volume a été allégé et d’autres exercices privilégiés pour respecter la récupération.`,
    )
  }
  if (input.energy === 1) notes.push('Énergie basse aujourd’hui : la séance a été adoucie. Chaque mouvement compte !')

  const W = nearestKey(WARMUP_MIN, d)
  const C = nearestKey(COOLDOWN_MIN, d) + (input.type === 'douce' || input.dayGoal === 'detente' || input.dayGoal === 'mobilite' ? 1 : 0)
  const used = new Set<string>()
  const warmup = buildWarmup(W, zones, input, ctx, rnd)
  warmup.forEach((w) => used.add(w.exerciseId))

  let main: PlanItem[] = []
  let cardio: PlanItem[] = []
  const body = Math.max(4, d - W - C)

  if (input.type === 'mobilite') {
    main = selectMobilityMain(body, zones, ctx, rnd)
  } else if (input.type === 'cardio') {
    const coreMin = d >= 45 ? 7 : 0
    cardio = buildCardio(body - coreMin, input, ctx, rnd, used)
    if (coreMin) {
      main = selectMain(coreMin, ['abdominaux', 'obliques', 'lombaires'], input, ctx, fatigue, rnd, []).map((s) => s.item)
    }
  } else {
    let K = 0
    if (input.dayGoal === 'endurance') K = d >= 30 ? Math.round(body * 0.35) : 0
    else if (input.dayGoal === 'tonification') K = d >= 45 ? 10 : 0
    else if (input.dayGoal === 'force') K = d >= 75 ? 10 : 0
    else if (input.dayGoal === 'detente' || input.type === 'douce') K = d >= 45 ? 8 : 0
    else if (input.dayGoal === 'mobilite') K = 0
    if (K) cardio = buildCardio(K, input, ctx, rnd, used)
    const K2 = cardio.reduce((a, b) => a + b.estMin, 0)
    const mainMin = body - K2
    main = selectMain(mainMin, zones, input, ctx, fatigue, rnd, ctx.priority ?? []).map((s) => s.item)
    if (input.dayGoal === 'mobilite') {
      const used2 = main.reduce((a, b) => a + b.estMin, 0)
      if (mainMin - used2 >= 2) main.push(...selectMobilityMain(mainMin - used2, zones, ctx, rnd))
    }
  }

  const cooldown = buildCooldown(C, zones, ctx, rnd)
  const items = [...warmup, ...main, ...cardio, ...cooldown]
  if (!main.length && !cardio.length) {
    notes.push('Peu d’exercices correspondent au matériel sélectionné. Ajoutez des machines dans votre profil pour plus de choix.')
  }

  return {
    id: uidItem(),
    title: sessionTitle(input.type, input.zones.length && input.type === 'personnalisee' ? input.zones : []),
    type: input.type,
    durationMin: d,
    zones,
    dayGoal: input.dayGoal,
    energy: input.energy,
    intensity: input.intensity,
    items,
    createdAt: new Date().toISOString(),
    notes,
    equipment: input.equipment,
  }
}

export function planDuration(items: PlanItem[]): number {
  return Math.round(items.reduce((a, b) => a + b.estMin, 0))
}

// ———————————————————————————— Remplacement d'exercices

function categoryFamily(e: Exercise): string {
  if (e.category === 'force' || e.category === 'gainage') return 'force'
  if (e.category === 'echauffement' || e.category === 'etirement') return 'souplesse'
  return e.category
}

/**
 * Alternatives à un exercice. Avec `busyMachine`, on exclut le même équipement
 * (bouton « Machine occupée »).
 */
export function alternativesFor(
  exerciseId: string,
  opts: { equipment: EquipmentId[]; avoided?: string[]; excludeIds?: string[]; busyMachine?: boolean; level?: Level },
): Exercise[] {
  const ex = getExercise(exerciseId)
  if (!ex) return []
  const avoided = new Set([...(opts.avoided ?? []), ...(opts.excludeIds ?? []), ex.id])
  const listed = new Set(ex.alternatives)
  return EXERCISES.filter(
    (e) =>
      !avoided.has(e.id) &&
      categoryFamily(e) === categoryFamily(ex) &&
      isAvailable(e, opts.equipment) &&
      (!opts.busyMachine || e.equipment !== ex.equipment) &&
      (e.primary.some((m) => ex.primary.includes(m)) || listed.has(e.id) || ex.category === 'cardio'),
  )
    .map((e) => {
      let s = 0
      if (listed.has(e.id)) s += 10
      s += e.primary.filter((m) => ex.primary.includes(m)).length * 3
      s += e.secondary.filter((m) => ex.secondary.includes(m)).length
      if (e.pattern === ex.pattern) s += 2
      if (opts.level === 'debutant' && e.difficulty === 3) s -= 6
      return { e, s }
    })
    .sort((a, b) => b.s - a.s)
    .map((x) => x.e)
}

/** Remplace un élément de plan par un autre exercice, en conservant la prescription adaptée */
export function replaceItem(item: PlanItem, newExerciseId: string, plan: Pick<SessionPlan, 'dayGoal' | 'intensity' | 'energy'>, level: Level): PlanItem {
  const ex = getExercise(newExerciseId)!
  if (ex.timeBased && ex.category !== 'gainage') {
    return { ...item, uid: uidItem(), exerciseId: ex.id, timeSec: item.timeSec ?? ex.defaultTimeSec, estMin: item.estMin }
  }
  const p = prescribe(ex, { dayGoal: plan.dayGoal, intensity: plan.intensity, level, energy: plan.energy })
  return { ...item, ...p, uid: uidItem(), exerciseId: ex.id, estMin: estimateMinutes(ex, p) }
}

/** Crée un élément de plan pour un exercice ajouté manuellement */
export function itemForExercise(exerciseId: string, plan: Pick<SessionPlan, 'dayGoal' | 'intensity' | 'energy'>, level: Level): PlanItem {
  const ex = getExercise(exerciseId)!
  const phase: Phase = ex.category === 'cardio' ? 'cardio' : ex.category === 'etirement' ? 'retour' : ex.category === 'echauffement' ? 'echauffement' : 'principal'
  if (ex.timeBased && ex.category !== 'gainage') return timedItem(ex, phase, (ex.defaultTimeSec ?? 60) / 60)
  const p = prescribe(ex, { dayGoal: plan.dayGoal, intensity: plan.intensity, level, energy: plan.energy })
  return makeItem(ex, phase, p)
}

export function recomputeEst(item: PlanItem): PlanItem {
  const ex = getExercise(item.exerciseId)
  if (!ex) return item
  if (ex.timeBased && ex.category !== 'gainage') return { ...item, estMin: Math.max(0.5, Math.round(((item.timeSec ?? 60) * item.sets + item.restSec * (item.sets - 1)) / 30) / 2) }
  return { ...item, estMin: estimateMinutes(ex, item) }
}
