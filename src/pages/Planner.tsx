import { CalendarPlus, Moon, MoveRight, Play, Sparkles, Trash2, Wand2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { RhythmSection } from '../components/ProfileSections'
import { Badge, Button, Card, cx, EmptyState, Field, IconButton, inputClass, PageHeader, SectionTitle, Segmented, Sheet, useUI } from '../components/ui'
import { db } from '../db/db'
import { saveDraft } from '../db/actions'
import type { PlannedSession, SessionType } from '../db/models'
import { saveProfile } from '../db/profile'
import { SESSION_TYPES, SESSION_TYPE_LABEL } from '../engine/generator'
import { adaptPlanning, generateFourWeeks, generateWeek } from '../engine/planner'
import { usePlanned, useProfile, useSessions } from '../hooks/data'
import { addDays, dayKey, formatDayShort, fromDayKey, startOfWeek, weekdayIndex } from '../lib/dates'
import { planFromPlanned } from '../lib/session'
import { defaultDayGoal } from '../data/goals'

const INT: Record<string, string> = { douce: 'douce', moderee: 'modérée', soutenue: 'soutenue' }

export default function Planner() {
  const profile = useProfile()
  const planned = usePlanned()
  const sessions = useSessions()
  const nav = useNavigate()
  const { toast, confirm } = useUI()
  const [start, setStart] = useState<'cette' | 'prochaine'>(() => (weekdayIndex(new Date()) >= 4 ? 'prochaine' : 'cette'))
  const [moveFor, setMoveFor] = useState<PlannedSession | null>(null)
  const [editFor, setEditFor] = useState<PlannedSession | null>(null)
  const [addOpen, setAddOpen] = useState(false)
  const today = dayKey()

  const upcoming = useMemo(() => (planned ?? []).filter((p) => p.date >= today), [planned, today])
  const missed = useMemo(() => (planned ?? []).filter((p) => p.kind === 'seance' && !p.completedSessionId && p.date < today && p.date >= dayKey(addDays(new Date(), -14))), [planned, today])
  const weeks = useMemo(() => {
    const m = new Map<string, PlannedSession[]>()
    for (const p of upcoming) {
      const k = dayKey(startOfWeek(fromDayKey(p.date)))
      m.set(k, [...(m.get(k) ?? []), p])
    }
    return [...m.entries()]
  }, [upcoming])

  if (!profile || !planned || !sessions) return null

  const weekStart = start === 'cette' ? startOfWeek() : addDays(startOfWeek(), 7)
  const replaceRange = async (items: PlannedSession[]) => {
    const from = items[0]?.date
    const to = items[items.length - 1]?.date
    const existing = planned.filter((p) => p.date >= from && p.date <= to && !p.completedSessionId)
    if (existing.length && !(await confirm({ title: 'Remplacer le planning existant ?', text: `${existing.length} élément(s) déjà prévus sur cette période seront remplacés.`, confirmLabel: 'Remplacer' }))) return false
    await db.planned.bulkDelete(existing.map((p) => p.id))
    // on ne replanifie pas les jours déjà passés de la semaine en cours
    await db.planned.bulkPut(items.filter((p) => p.date >= today))
    return true
  }
  const opts = { weekStart, trainingDays: profile.trainingDays, sessionsPerWeek: profile.sessionsPerWeek, goals: profile.goals, durationMin: profile.avgDuration, level: profile.level }

  const startPlanned = async (p: PlannedSession) => {
    await saveDraft(planFromPlanned(profile, sessions, p), { plannedId: p.id })
    nav('/entrainement/apercu')
  }

  return (
    <main className="pb-nav px-5">
      <PageHeader title="Planning" subtitle="Flexible, sans jamais vous pénaliser" back />

      <Card className="p-4">
        <RhythmSection value={profile} onChange={saveProfile} />
      </Card>

      <SectionTitle>Générer un programme</SectionTitle>
      <Card className="space-y-3">
        <Segmented
          value={start}
          onChange={setStart}
          options={[
            { value: 'cette', label: 'Cette semaine' },
            { value: 'prochaine', label: 'Semaine prochaine' },
          ]}
        />
        <Button
          block
          size="lg"
          icon={<CalendarPlus size={18} />}
          onClick={async () => {
            if (await replaceRange(generateWeek(opts))) toast('Semaine planifiée 🌿')
          }}
        >
          Programme d’une semaine
        </Button>
        <Button
          block
          size="lg"
          variant="secondary"
          icon={<Sparkles size={18} />}
          onClick={async () => {
            if (await replaceRange(generateFourWeeks(opts))) toast('Programme progressif de 4 semaines créé')
          }}
        >
          Programme progressif sur 4 semaines
        </Button>
        <p className="text-sm text-muted">Intensité qui augmente doucement, puis une semaine allégée pour récupérer. Les jours non choisis deviennent des jours de récupération.</p>
      </Card>

      {missed.length > 0 && (
        <Card className="mt-4 bg-lavender-soft">
          <p className="font-semibold">
            {missed.length} séance{missed.length > 1 ? 's' : ''} non réalisée{missed.length > 1 ? 's' : ''} récemment
          </p>
          <p className="mt-1 text-sm">Pas de souci, la vie a ses imprévus ! Voulez-vous adapter automatiquement votre planning à vos disponibilités ?</p>
          <Button
            className="mt-3"
            icon={<Wand2 size={16} />}
            onClick={async () => {
              const { updated, moved, removed } = adaptPlanning(planned, new Date(), profile.trainingDays)
              await db.transaction('rw', db.planned, async () => {
                await db.planned.clear()
                await db.planned.bulkPut(updated)
              })
              toast(moved.length || removed.length ? `${moved.length} séance(s) déplacée(s)${removed.length ? `, ${removed.length} retirée(s) sans pénalité` : ''}` : 'Planning déjà à jour')
            }}
          >
            Adapter mon planning
          </Button>
        </Card>
      )}

      <SectionTitle action={<Button size="sm" variant="soft" icon={<CalendarPlus size={15} />} onClick={() => setAddOpen(true)}>Ajouter</Button>}>À venir</SectionTitle>
      {weeks.length === 0 && <EmptyState title="Aucune séance planifiée" text="Générez un programme ou ajoutez une séance à la date de votre choix." />}
      {weeks.map(([wk, items]) => (
        <section key={wk} className="mb-4">
          <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-muted">
            Semaine du {formatDayShort(fromDayKey(wk))}
            {items[0]?.label ? ` · ${items[0].label.replace(/^Semaine \d · /, '')}` : ''}
          </p>
          <div className="space-y-2">
            {items.map((p) => (
              <Card key={p.id} className={cx('p-3', p.kind === 'repos' && 'bg-surface-2 shadow-none')}>
                <div className="flex items-center gap-3">
                  <span className={cx('flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl', p.kind === 'repos' ? 'bg-sand-soft' : p.completedSessionId ? 'bg-sage-strong text-on-accent' : 'bg-lavender-soft')}>
                    {p.kind === 'repos' ? <Moon size={18} /> : p.completedSessionId ? '✓' : <Play size={16} />}
                  </span>
                  <button type="button" className="min-w-0 flex-1 text-left" onClick={() => p.kind === 'seance' && setEditFor(p)}>
                    <span className="block text-sm text-muted">{formatDayShort(fromDayKey(p.date))}{p.date === today ? ' · aujourd’hui' : ''}</span>
                    <span className="block truncate font-semibold">{p.kind === 'repos' ? 'Récupération' : `${SESSION_TYPE_LABEL[p.type]} · ${p.durationMin} min`}</span>
                  </button>
                  {p.kind === 'seance' && !p.completedSessionId && <Badge tone="neutral">{INT[p.intensity]}</Badge>}
                </div>
                <div className="mt-2 flex justify-end gap-1 border-t border-line/50 pt-1.5">
                  {p.kind === 'seance' && !p.completedSessionId && (
                    <Button size="sm" variant="soft" icon={<Play size={14} />} onClick={() => startPlanned(p)}>
                      Démarrer
                    </Button>
                  )}
                  <IconButton label="Déplacer" onClick={() => setMoveFor(p)}>
                    <MoveRight size={17} />
                  </IconButton>
                  <IconButton
                    label={p.kind === 'repos' ? 'Transformer en séance' : 'Transformer en jour de repos'}
                    onClick={() => db.planned.put({ ...p, kind: p.kind === 'repos' ? 'seance' : 'repos', durationMin: p.kind === 'repos' ? profile.avgDuration : p.durationMin, type: p.kind === 'repos' ? 'full_body' : p.type })}
                  >
                    {p.kind === 'repos' ? <Play size={17} /> : <Moon size={17} />}
                  </IconButton>
                  <IconButton label="Supprimer" className="text-rose" onClick={() => db.planned.delete(p.id)}>
                    <Trash2 size={17} />
                  </IconButton>
                </div>
              </Card>
            ))}
          </div>
        </section>
      ))}

      <MoveSheet item={moveFor} onClose={() => setMoveFor(null)} onSave={async (date) => {
        if (!moveFor) return
        await db.planned.put({ ...moveFor, date })
        setMoveFor(null)
        toast('Séance déplacée')
      }} />

      <EditSheet item={editFor} onClose={() => setEditFor(null)} onSave={async (p) => {
        await db.planned.put(p)
        setEditFor(null)
      }} />

      <AddSheet open={addOpen} onClose={() => setAddOpen(false)} onSave={async (p) => {
        await db.planned.put({ ...p, id: 'pl_' + Date.now().toString(36), intensity: profile.level === 'debutant' ? 'douce' : 'moderee', dayGoal: defaultDayGoal(profile.goals) })
        setAddOpen(false)
        toast('Ajouté au planning')
      }} defaultDuration={profile.avgDuration} />
    </main>
  )
}

function MoveSheet({ item, onClose, onSave }: { item: PlannedSession | null; onClose: () => void; onSave: (d: string) => void }) {
  const [date, setDate] = useState('')
  return (
    <Sheet open={!!item} onClose={onClose} title="Déplacer" footer={<Button block size="lg" onClick={() => onSave(date || item!.date)}>Déplacer</Button>}>
      <Field label="Nouvelle date">
        <input type="date" className={inputClass} defaultValue={item?.date} min={dayKey()} onChange={(e) => setDate(e.target.value)} />
      </Field>
    </Sheet>
  )
}

function EditSheet({ item, onClose, onSave }: { item: PlannedSession | null; onClose: () => void; onSave: (p: PlannedSession) => void }) {
  const [p, setP] = useState<PlannedSession | null>(null)
  const cur = p && item && p.id === item.id ? p : item
  if (!cur) return null
  return (
    <Sheet open={!!item} onClose={() => (setP(null), onClose())} title="Modifier la séance prévue" footer={<Button block size="lg" onClick={() => (onSave(cur), setP(null))}>Enregistrer</Button>}>
      <div className="space-y-4">
        <Field label="Type de séance">
          <select className={inputClass} value={cur.type} onChange={(e) => setP({ ...cur, type: e.target.value as SessionType })}>
            {SESSION_TYPES.filter((t) => t.id !== 'personnalisee').map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Durée">
          <select className={inputClass} value={cur.durationMin} onChange={(e) => setP({ ...cur, durationMin: Number(e.target.value) })}>
            {[15, 20, 30, 45, 60, 75, 90].map((d) => (
              <option key={d} value={d}>
                {d} min
              </option>
            ))}
          </select>
        </Field>
        <Segmented
          value={cur.intensity}
          onChange={(intensity) => setP({ ...cur, intensity })}
          options={[
            { value: 'douce', label: 'Douce' },
            { value: 'moderee', label: 'Modérée' },
            { value: 'soutenue', label: 'Soutenue' },
          ]}
        />
      </div>
    </Sheet>
  )
}

function AddSheet({ open, onClose, onSave, defaultDuration }: { open: boolean; onClose: () => void; onSave: (p: Omit<PlannedSession, 'id' | 'intensity' | 'dayGoal'>) => void; defaultDuration: number }) {
  const [date, setDate] = useState(dayKey())
  const [kind, setKind] = useState<'seance' | 'repos'>('seance')
  const [type, setType] = useState<SessionType>('full_body')
  const [dur, setDur] = useState(defaultDuration)
  return (
    <Sheet open={open} onClose={onClose} title="Ajouter au planning" footer={<Button block size="lg" onClick={() => onSave({ date, kind, type, durationMin: kind === 'repos' ? 0 : dur })}>Ajouter</Button>}>
      <div className="space-y-4">
        <Segmented
          value={kind}
          onChange={setKind}
          options={[
            { value: 'seance', label: 'Séance' },
            { value: 'repos', label: 'Récupération' },
          ]}
        />
        <Field label="Date">
          <input type="date" className={inputClass} value={date} min={dayKey()} onChange={(e) => setDate(e.target.value)} />
        </Field>
        {kind === 'seance' && (
          <>
            <Field label="Type de séance">
              <select className={inputClass} value={type} onChange={(e) => setType(e.target.value as SessionType)}>
                {SESSION_TYPES.filter((t) => t.id !== 'personnalisee').map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Durée">
              <select className={inputClass} value={dur} onChange={(e) => setDur(Number(e.target.value))}>
                {[15, 20, 30, 45, 60, 75, 90].map((d) => (
                  <option key={d} value={d}>
                    {d} min
                  </option>
                ))}
              </select>
            </Field>
          </>
        )}
      </div>
    </Sheet>
  )
}
