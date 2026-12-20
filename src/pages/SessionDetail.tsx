import { useLiveQuery } from 'dexie-react-hooks'
import { Copy, Heart, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Badge, Button, Card, inputClass, PageHeader, SectionTitle, useUI } from '../components/ui'
import { getExercise } from '../data/exercises'
import { MUSCLES } from '../data/muscles'
import { db } from '../db/db'
import { planFromSession, saveDraft, saveTemplate } from '../db/actions'
import { FEELING_EMOJI, FEELING_LABEL, countDoneSets } from '../engine/stats'
import { formatDuration, formatLongDate, formatTime } from '../lib/dates'
import { formatKg, secondsLabel } from '../lib/format'

const FB: Record<string, string> = { trop_facile: 'Trop facile', adapte: 'Adapté', difficile: 'Difficile', trop_difficile: 'Trop difficile' }
const INT: Record<string, string> = { douce: 'Douce', moderee: 'Modérée', soutenue: 'Soutenue' }

export default function SessionDetail() {
  const { id } = useParams()
  const s = useLiveQuery(() => db.sessions.get(id ?? ''), [id])
  const nav = useNavigate()
  const { confirm, toast } = useUI()
  const [note, setNote] = useState('')
  useEffect(() => setNote(s?.note ?? ''), [s?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!s) return null

  return (
    <main className="pb-nav px-5">
      <PageHeader title={s.title} subtitle={`${formatLongDate(s.date)} · ${formatTime(s.date)}`} back />
      <div className="grid grid-cols-3 gap-2.5">
        <Card className="p-3 text-center">
          <p className="font-display text-xl font-semibold">{formatDuration(s.durationSec)}</p>
          <p className="text-xs text-muted">Durée</p>
        </Card>
        <Card className="p-3 text-center">
          <p className="font-display text-xl font-semibold">{countDoneSets(s)}</p>
          <p className="text-xs text-muted">Séries</p>
        </Card>
        <Card className="p-3 text-center">
          <p className="font-display text-xl font-semibold">{s.feeling ? FEELING_EMOJI[s.feeling] : '—'}</p>
          <p className="text-xs text-muted">{s.feeling ? FEELING_LABEL[s.feeling] : 'Ressenti'}</p>
        </Card>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        <Badge tone="sand">Intensité {INT[s.intensity]?.toLowerCase()}</Badge>
        {s.zones.map((z) => (
          <Badge key={z}>{MUSCLES[z].short}</Badge>
        ))}
      </div>

      <SectionTitle>Exercices réalisés</SectionTitle>
      <div className="space-y-2.5">
        {s.exercises.map((l) => {
          const ex = getExercise(l.exerciseId)
          const done = l.sets.filter((x) => x.done)
          return (
            <Card key={l.uid} className="p-3.5">
              <div className="flex items-start justify-between gap-2">
                <button type="button" className="text-left font-semibold" onClick={() => nav(`/exercices/${l.exerciseId}`)}>
                  {ex?.nameFr ?? l.exerciseId}
                </button>
                {l.skipped ? <Badge tone="neutral">Passé</Badge> : l.feedback && <Badge tone="lavender">{FB[l.feedback]}</Badge>}
              </div>
              {done.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {done.map((set, i) => (
                    <span key={i} className="rounded-xl bg-surface-2 px-2.5 py-1 text-sm tabular-nums">
                      {set.durationSec !== undefined && ex?.timeBased
                        ? `${secondsLabel(set.durationSec)}${set.level !== undefined ? ` · niv. ${set.level}` : ''}`
                        : `${set.reps ?? '?'} rép.${set.weight ? ` × ${formatKg(set.weight)}` : ''}`}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-1 text-sm text-muted">Aucune série validée</p>
              )}
              {l.painReported && <p className="mt-2 text-sm text-rose">🩹 Inconfort signalé</p>}
            </Card>
          )
        })}
      </div>

      <SectionTitle>Note personnelle</SectionTitle>
      <textarea className={inputClass + ' min-h-24'} value={note} placeholder="Ajouter une note…" onChange={(e) => setNote(e.target.value)} onBlur={() => db.sessions.update(s.id, { note: note.trim() || undefined })} />

      <div className="mt-6 space-y-2.5">
        <Button
          block
          size="lg"
          icon={<Copy size={18} />}
          onClick={async () => {
            await saveDraft(planFromSession(s))
            nav('/entrainement/apercu')
          }}
        >
          Refaire cette séance
        </Button>
        <Button
          block
          size="lg"
          variant="secondary"
          icon={<Heart size={18} />}
          onClick={async () => {
            await saveTemplate(planFromSession(s), s.title, true)
            toast('Ajoutée aux favoris 💜')
          }}
        >
          Enregistrer en favori
        </Button>
        <Button
          block
          size="lg"
          variant="danger"
          icon={<Trash2 size={18} />}
          onClick={async () => {
            if (await confirm({ title: 'Supprimer cette séance ?', text: 'Elle sera retirée de votre historique et de vos graphiques.', confirmLabel: 'Supprimer', danger: true })) {
              await db.sessions.delete(s.id)
              nav('/progression', { replace: true })
            }
          }}
        >
          Supprimer de l’historique
        </Button>
      </div>
    </main>
  )
}
