import { useLiveQuery } from 'dexie-react-hooks'
import { Heart, TrendingUp } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { BodySvg } from '../components/BodyMap'
import { Badge, Button, Card, cx, inputClass, SectionTitle, useUI } from '../components/ui'
import { getExercise } from '../data/exercises'
import { MUSCLES, MUSCLE_IDS } from '../data/muscles'
import { db } from '../db/db'
import { planFromSession, saveTemplate } from '../db/actions'
import type { Feeling } from '../db/models'
import { compareWithPrevious } from '../engine/progression'
import { sessionMuscleSets } from '../engine/recovery'
import { countDoneExercises, countDoneSets, FEELING_EMOJI, FEELING_LABEL } from '../engine/stats'
import { useSessions } from '../hooks/data'
import { formatDuration } from '../lib/dates'

const FEELINGS: Feeling[] = ['tres_bien', 'bien', 'fatiguee', 'tres_fatiguee', 'douleur']

export default function Summary() {
  const { id } = useParams()
  const session = useLiveQuery(() => db.sessions.get(id ?? ''), [id])
  const sessions = useSessions()
  const nav = useNavigate()
  const { toast } = useUI()
  const [feeling, setFeeling] = useState<Feeling | undefined>()
  const [note, setNote] = useState('')
  const [painEx, setPainEx] = useState<string>('')

  useEffect(() => {
    if (session) {
      setFeeling(session.feeling)
      setNote(session.note ?? '')
      setPainEx(session.painExerciseId ?? session.exercises.find((e) => e.painReported)?.exerciseId ?? '')
    }
  }, [session?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!session || !sessions) return null
  const muscles = sessionMuscleSets(session, false)
  const max = Math.max(1, ...Object.values(muscles))
  const heat = Object.fromEntries(MUSCLE_IDS.map((m) => [m, muscles[m] / max]))
  const worked = MUSCLE_IDS.filter((m) => muscles[m] > 0)
  const comparisons = compareWithPrevious(session, sessions)
  const doneEx = session.exercises.filter((l) => l.sets.some((s) => s.done))

  const save = async () => {
    await db.sessions.update(session.id, { feeling, note: note.trim() || undefined, painExerciseId: feeling === 'douleur' ? painEx || undefined : undefined })
    if (feeling === 'douleur' && painEx) {
      // on mémorise la douleur sur l'exercice concerné : la prochaine suggestion sera plus prudente
      const s = await db.sessions.get(session.id)
      if (s) await db.sessions.put({ ...s, exercises: s.exercises.map((l) => (l.exerciseId === painEx ? { ...l, painReported: true } : l)) })
    }
    toast('Bilan enregistré 🌿')
    nav('/', { replace: true })
  }

  return (
    <main className="pt-safe px-5 pb-[calc(env(safe-area-inset-bottom)+2rem)]">
      <div className="animate-pop mt-6 text-center">
        <p className="text-5xl">🌸</p>
        <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight">Bravo, séance terminée !</h1>
        <p className="mt-1 text-muted">Vous avez pris ce temps pour vous. C’est précieux.</p>
      </div>

      <div className="mt-6 grid grid-cols-3 gap-2.5">
        <Stat label="Durée" value={formatDuration(session.durationSec)} />
        <Stat label="Exercices" value={String(countDoneExercises(session))} />
        <Stat label="Séries" value={String(countDoneSets(session))} />
      </div>

      <SectionTitle>Zones travaillées</SectionTitle>
      <Card className="flex items-center gap-3">
        <div className="flex w-[44%] shrink-0 gap-1">
          <BodySvg side="face" heat={heat} compact />
          <BodySvg side="dos" heat={heat} compact />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {worked.length ? worked.map((m) => <Badge key={m}>{MUSCLES[m].label}</Badge>) : <p className="text-sm text-muted">Séance de mobilité et de détente.</p>}
        </div>
      </Card>

      {comparisons.length > 0 && (
        <>
          <SectionTitle>Vos évolutions</SectionTitle>
          <Card className="space-y-2">
            {comparisons.map((c) => (
              <p key={c.exerciseId} className="flex items-start gap-2 text-[15px]">
                <TrendingUp size={18} className="mt-0.5 shrink-0 text-sage-strong" />
                {c.text}
              </p>
            ))}
          </Card>
        </>
      )}

      <SectionTitle>Comment vous sentez-vous ?</SectionTitle>
      <div className="grid grid-cols-5 gap-2">
        {FEELINGS.map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={feeling === f}
            onClick={() => setFeeling(feeling === f ? undefined : f)}
            className={cx(
              'flex flex-col items-center gap-1 rounded-2xl border px-1 py-3 text-[11px] font-semibold leading-tight transition',
              feeling === f ? (f === 'douleur' ? 'border-rose bg-rose-soft' : 'border-sage-strong bg-sage-soft') : 'border-line bg-surface',
            )}
          >
            <span className="text-2xl">{FEELING_EMOJI[f]}</span>
            {FEELING_LABEL[f]}
          </button>
        ))}
      </div>

      {feeling === 'douleur' && (
        <div className="animate-fade-up mt-3 rounded-3xl bg-rose-soft p-4 text-[15px]">
          <p className="font-semibold">Prenez soin de vous 🤍</p>
          <p className="mt-1">
            Si vous avez ressenti une douleur, arrêtez l’exercice concerné et ne forcez pas. Si elle persiste ou vous inquiète, demandez l’avis d’un médecin ou d’un kinésithérapeute.
          </p>
          <label className="mt-3 block text-sm font-semibold">
            Exercice concerné (facultatif)
            <select value={painEx} onChange={(e) => setPainEx(e.target.value)} className={inputClass + ' mt-1'}>
              <option value="">Je ne sais pas / aucun en particulier</option>
              {doneEx.map((l) => (
                <option key={l.uid} value={l.exerciseId}>
                  {getExercise(l.exerciseId)?.nameFr}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      <SectionTitle>Note personnelle</SectionTitle>
      <textarea className={inputClass + ' min-h-28'} placeholder="Comment s’est passée votre séance ? (facultatif)" value={note} onChange={(e) => setNote(e.target.value)} />

      <div className="mt-6 space-y-2.5">
        <Button block size="xl" onClick={save}>
          Enregistrer mon bilan
        </Button>
        <Button
          block
          size="lg"
          variant="secondary"
          icon={<Heart size={18} />}
          onClick={async () => {
            await saveTemplate(planFromSession(session), session.title, true)
            toast('Séance ajoutée à vos favoris 💜')
          }}
        >
          Ajouter cette séance aux favoris
        </Button>
      </div>
    </main>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card className="p-3.5 text-center">
      <p className="font-display text-2xl font-semibold">{value}</p>
      <p className="text-xs text-muted">{label}</p>
    </Card>
  )
}
