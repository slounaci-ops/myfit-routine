import { getExercise } from '../data/exercises'
import { evaluateAchievements, ACHIEVEMENTS } from '../engine/achievements'
import { uidItem } from '../engine/generator'
import { lastPerformance, suggestNext } from '../engine/progression'
import { dayKey } from '../lib/dates'
import { db, uid } from './db'
import type { ActiveSession, CompletedSession, ExerciseLog, PlanItem, SessionPlan, Template } from './models'
import { getProfile } from './profile'

// ———————————————————————————— Brouillon de séance

export async function saveDraft(plan: SessionPlan, meta?: { plannedId?: string; templateId?: string }) {
  await db.kv.put({ key: 'draft', value: { plan, ...meta } })
}

export async function getDraft(): Promise<{ plan: SessionPlan; plannedId?: string; templateId?: string } | undefined> {
  return (await db.kv.get('draft'))?.value as never
}

export function clonePlan(plan: SessionPlan, title?: string): SessionPlan {
  return {
    ...plan,
    id: uidItem(),
    title: title ?? plan.title,
    createdAt: new Date().toISOString(),
    items: plan.items.map((i) => ({ ...i, uid: uidItem() })),
    notes: [],
  }
}

/** Plan reconstruit à partir d'une séance passée (exercices réellement réalisés) */
export function planFromSession(s: CompletedSession): SessionPlan {
  const base = s.plan && s.plan.items ? s.plan : undefined
  const items: PlanItem[] = s.exercises
    .filter((l) => !l.skipped)
    .map((l) => {
      const fromPlan = base?.items.find((i) => i.uid === l.uid)
      return {
        uid: uidItem(),
        exerciseId: l.exerciseId,
        phase: l.phase,
        sets: l.target.sets,
        repsMin: l.target.repsMin,
        repsMax: l.target.repsMax,
        timeSec: l.target.timeSec,
        restSec: l.target.restSec,
        estMin: fromPlan?.estMin ?? 3,
        note: fromPlan?.note,
      }
    })
  return {
    id: uidItem(),
    title: s.title,
    type: s.type,
    durationMin: base?.durationMin ?? Math.round(s.durationSec / 60),
    zones: s.zones,
    dayGoal: s.dayGoal,
    energy: s.energy,
    intensity: s.intensity,
    items,
    createdAt: new Date().toISOString(),
    notes: [],
  }
}

// ———————————————————————————— Séance en direct

function initLog(item: PlanItem, history: CompletedSession[]): ExerciseLog {
  const ex = getExercise(item.exerciseId)
  const last = lastPerformance(item.exerciseId, history)
  const sug = suggestNext(item.exerciseId, history)
  const weight = sug.weight ?? last?.maxWeight
  return {
    uid: item.uid,
    exerciseId: item.exerciseId,
    phase: item.phase,
    target: { sets: item.sets, repsMin: item.repsMin, repsMax: item.repsMax, timeSec: item.timeSec, restSec: item.restSec },
    sets: Array.from({ length: item.sets }, () =>
      ex?.timeBased
        ? { durationSec: item.timeSec, done: false }
        : { weight: last?.maxWeight !== undefined ? weight : undefined, reps: undefined, done: false },
    ),
  }
}

export async function startSession(plan: SessionPlan, plannedId?: string): Promise<void> {
  const history = await db.sessions.toArray()
  const active: ActiveSession = {
    id: 'current',
    plan,
    logs: plan.items.map((i) => initLog(i, history)),
    currentIndex: 0,
    startedAt: Date.now(),
    pausedMs: 0,
    plannedId,
    updatedAt: Date.now(),
  }
  await db.active.put(active)
  await db.kv.delete('draft')
}

export async function updateActive(mutator: (a: ActiveSession) => ActiveSession | void): Promise<void> {
  await db.transaction('rw', db.active, async () => {
    const a = await db.active.get('current')
    if (!a) return
    const copy: ActiveSession = structuredClone(a)
    const res = mutator(copy) ?? copy
    res.updatedAt = Date.now()
    await db.active.put(res)
  })
}

export function newLogFor(item: PlanItem, history: CompletedSession[]): ExerciseLog {
  return initLog(item, history)
}

export function elapsedMs(a: ActiveSession, now = Date.now()): number {
  const pausedNow = a.pausedAt ? now - a.pausedAt : 0
  return Math.max(0, now - a.startedAt - a.pausedMs - pausedNow)
}

/** Termine la séance en cours et l'enregistre dans l'historique */
export async function finishSession(): Promise<{ id: string; unlocked: string[] } | undefined> {
  const a = await db.active.get('current')
  if (!a) return
  const now = Date.now()
  const logs = a.logs.map((l) => ({ ...l, sets: l.sets.map((s) => ({ ...s })) }))
  const s: CompletedSession = {
    id: uid('s_'),
    date: new Date(a.startedAt).toISOString(),
    endedAt: new Date(now).toISOString(),
    durationSec: Math.round(elapsedMs(a, now) / 1000),
    title: a.plan.title,
    type: a.plan.type,
    zones: a.plan.zones,
    intensity: a.plan.intensity,
    energy: a.plan.energy,
    dayGoal: a.plan.dayGoal,
    exercises: logs,
    plan: a.plan,
    plannedId: a.plannedId,
  }
  let unlocked: string[] = []
  await db.transaction('rw', [db.sessions, db.active, db.planned, db.achievements, db.profile], async () => {
    await db.sessions.add(s)
    await db.active.delete('current')
    if (a.plannedId) {
      const p = await db.planned.get(a.plannedId)
      if (p) await db.planned.put({ ...p, completedSessionId: s.id })
    } else {
      // Une séance réalisée un jour planifié valide la séance prévue ce jour-là
      const today = dayKey(new Date(a.startedAt))
      const p = (await db.planned.where('date').equals(today).toArray()).find((x) => x.kind === 'seance' && !x.completedSessionId)
      if (p) await db.planned.put({ ...p, completedSessionId: s.id })
    }
    unlocked = await refreshAchievements()
  })
  return { id: s.id, unlocked }
}

export async function refreshAchievements(): Promise<string[]> {
  const sessions = await db.sessions.toArray()
  const profile = await getProfile()
  const ids = evaluateAchievements(sessions, profile.sessionsPerWeek)
  const existing = new Set((await db.achievements.toArray()).map((a) => a.id))
  const fresh = ids.filter((i) => !existing.has(i))
  const now = new Date().toISOString()
  if (fresh.length) await db.achievements.bulkPut(fresh.map((id) => ({ id, unlockedAt: now })))
  return fresh
}

export function achievementTitle(id: string) {
  return ACHIEVEMENTS.find((a) => a.id === id)
}

export async function abandonSession(): Promise<void> {
  await db.active.delete('current')
}

// ———————————————————————————— Modèles / favoris

export async function saveTemplate(plan: SessionPlan, name: string, favorite = true): Promise<Template> {
  const t: Template = { id: uid('t_'), name, plan: clonePlan(plan, name), favorite, createdAt: new Date().toISOString() }
  await db.templates.put(t)
  return t
}

// ———————————————————————————— Export / import

const EXPORT_VERSION = 1

async function blobToDataUrl(b: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result as string)
    r.onerror = reject
    r.readAsDataURL(b)
  })
}

async function dataUrlToBlob(d: string): Promise<Blob> {
  const res = await fetch(d)
  return res.blob()
}

export async function exportAll(includePhotos = true): Promise<string> {
  const [profile, sessions, templates, planned, body, photos, achievements, active] = await Promise.all([
    db.profile.toArray(),
    db.sessions.toArray(),
    db.templates.toArray(),
    db.planned.toArray(),
    db.body.toArray(),
    includePhotos ? db.photos.toArray() : Promise.resolve([]),
    db.achievements.toArray(),
    db.active.toArray(),
  ])
  const photosOut = await Promise.all(photos.map(async (p) => ({ ...p, blob: await blobToDataUrl(p.blob) })))
  return JSON.stringify(
    {
      app: 'myfit-routine',
      version: EXPORT_VERSION,
      exportedAt: new Date().toISOString(),
      data: { profile, sessions, templates, planned, body, photos: photosOut, achievements, active },
    },
    null,
    1,
  )
}

export async function importAll(json: string, mode: 'remplacer' | 'fusionner' = 'remplacer'): Promise<{ sessions: number }> {
  const parsed = JSON.parse(json)
  if (!parsed || parsed.app !== 'myfit-routine' || !parsed.data) throw new Error('Ce fichier ne semble pas être une sauvegarde de l’application.')
  const d = parsed.data
  const photos = await Promise.all((d.photos ?? []).map(async (p: { blob: string }) => ({ ...p, blob: await dataUrlToBlob(p.blob) })))
  await db.transaction('rw', [db.profile, db.sessions, db.templates, db.planned, db.body, db.photos, db.achievements, db.active], async () => {
    if (mode === 'remplacer') {
      await Promise.all([db.profile.clear(), db.sessions.clear(), db.templates.clear(), db.planned.clear(), db.body.clear(), db.photos.clear(), db.achievements.clear(), db.active.clear()])
    }
    if (d.profile?.length) await db.profile.bulkPut(d.profile)
    if (d.sessions?.length) await db.sessions.bulkPut(d.sessions)
    if (d.templates?.length) await db.templates.bulkPut(d.templates)
    if (d.planned?.length) await db.planned.bulkPut(d.planned)
    if (d.body?.length) await db.body.bulkPut(d.body)
    if (photos.length) await db.photos.bulkPut(photos)
    if (d.achievements?.length) await db.achievements.bulkPut(d.achievements)
    if (d.active?.length && mode === 'remplacer') await db.active.bulkPut(d.active)
  })
  return { sessions: d.sessions?.length ?? 0 }
}

function csvCell(v: unknown): string {
  const s = v === undefined || v === null ? '' : String(v)
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** Export CSV de l'historique (une ligne par série), séparateur « ; » pour Excel en français */
export async function exportCsv(): Promise<string> {
  const sessions = await db.sessions.orderBy('date').toArray()
  const header = ['Date', 'Heure', 'Séance', 'Durée (min)', 'Intensité', 'Ressenti', 'Zones', 'Exercice', 'Série', 'Charge (kg)', 'Répétitions', 'Durée (s)', 'Niveau cardio', 'Ressenti exercice', 'Note']
  const rows: string[] = [header.join(';')]
  for (const s of sessions) {
    const d = new Date(s.date)
    for (const l of s.exercises) {
      const ex = getExercise(l.exerciseId)
      l.sets.forEach((set, i) => {
        if (!set.done) return
        rows.push(
          [
            dayKey(d),
            d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
            s.title,
            Math.round(s.durationSec / 60),
            s.intensity,
            s.feeling ?? '',
            s.zones.join(', '),
            ex?.nameFr ?? l.exerciseId,
            i + 1,
            set.weight?.toString().replace('.', ',') ?? '',
            set.reps ?? '',
            set.durationSec ?? '',
            set.level ?? '',
            l.feedback ?? '',
            i === 0 && l === s.exercises[0] ? s.note ?? '' : '',
          ]
            .map(csvCell)
            .join(';'),
        )
      })
    }
  }
  return '\ufeff' + rows.join('\n')
}

export function download(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

/** Partage natif (iPhone : « Enregistrer dans Fichiers ») avec repli sur le téléchargement */
export async function shareOrDownload(filename: string, content: string, type: string) {
  try {
    const file = new File([content], filename, { type })
    const nav = navigator as Navigator & { canShare?: (d: unknown) => boolean }
    if (nav.canShare?.({ files: [file] }) && /iPhone|iPad|iPod/.test(navigator.userAgent)) {
      await navigator.share({ files: [file], title: filename })
      return
    }
  } catch (e) {
    if ((e as Error).name === 'AbortError') return
  }
  download(filename, content, type)
}

export async function deleteAllData() {
  await db.delete()
  await db.open()
}
