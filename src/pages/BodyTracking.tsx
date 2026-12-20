import { Lock, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ChartCard, SimpleLine } from '../components/Charts'
import { PhotoInput } from '../components/PhotoInput'
import { Button, Card, Chip, cx, EmptyState, Field, inputClass, PageHeader, SectionTitle, Sheet, Toggle, useUI } from '../components/ui'
import { db, uid } from '../db/db'
import type { BodyEntry, BodyMetric } from '../db/models'
import { saveProfile } from '../db/profile'
import { useBlobUrl, useBodyEntries, useProfile } from '../hooks/data'
import { useLiveQuery } from 'dexie-react-hooks'
import { dayKey, formatShortDate } from '../lib/dates'
import { parseDecimal } from '../lib/format'

const METRICS: { id: BodyMetric; label: string }[] = [
  { id: 'energie', label: 'Énergie' },
  { id: 'sommeil', label: 'Sommeil' },
  { id: 'humeur', label: 'Humeur' },
  { id: 'mensurations', label: 'Mensurations' },
  { id: 'poids', label: 'Poids' },
  { id: 'photos', label: 'Photos de progression' },
]
const SCALE = ['😣', '😕', '😐', '🙂', '😄']

export default function BodyTracking() {
  const p = useProfile()
  const entries = useBodyEntries()
  const { confirm, toast } = useUI()
  const [open, setOpen] = useState(false)
  const chrono = useMemo(() => [...(entries ?? [])].sort((a, b) => a.date.localeCompare(b.date)).map((e) => ({ ...e, label: formatShortDate(e.date + 'T12:00') })), [entries])
  if (!p || !entries) return null
  const has = (m: BodyMetric) => p.bodyMetrics.includes(m)

  if (!p.bodyTrackingEnabled) {
    return (
      <main className="pb-nav px-5">
        <PageHeader title="Suivi corporel" back />
        <Card className="p-6 text-center">
          <Lock className="mx-auto text-sage-strong" />
          <p className="mt-3 font-display text-xl font-semibold">Un espace privé et facultatif</p>
          <p className="mt-2 text-[15px] text-muted">
            Notez si vous le souhaitez votre énergie, votre sommeil, votre humeur, vos mensurations ou votre poids. Tout reste sur votre appareil, et vous choisissez ce que vous suivez.
          </p>
          <p className="mt-2 text-[15px] text-muted">Votre progression ne se résume jamais à un chiffre sur une balance.</p>
          <Button className="mt-5" size="lg" onClick={() => saveProfile({ bodyTrackingEnabled: true })}>
            Activer le suivi corporel
          </Button>
        </Card>
      </main>
    )
  }

  return (
    <main className="pb-nav px-5">
      <PageHeader title="Suivi corporel" subtitle="Privé · facultatif · sans jugement" back />
      <p className="mb-3 text-[15px] text-muted">Bien-être, énergie, sommeil : ce sont aussi de vrais signes de progrès. 🌿</p>
      <Button block size="lg" icon={<Plus size={18} />} onClick={() => setOpen(true)}>
        Nouvelle entrée
      </Button>

      <SectionTitle>Ce que je suis</SectionTitle>
      <div className="flex flex-wrap gap-2">
        {METRICS.map((m) => (
          <Chip key={m.id} selected={has(m.id)} onClick={() => saveProfile({ bodyMetrics: has(m.id) ? p.bodyMetrics.filter((x) => x !== m.id) : [...p.bodyMetrics, m.id] })}>
            {m.label}
          </Chip>
        ))}
      </div>

      {entries.length === 0 ? (
        <div className="mt-6">
          <EmptyState title="Aucune entrée" text="Ajoutez une première entrée quand vous le souhaitez." />
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          {(has('energie') || has('humeur')) && (
            <ChartCard title="Énergie & humeur" subtitle="Sur 5" empty={!chrono.some((e) => e.energy || e.mood)}>
              <SimpleLine data={chrono} x="label" y={has('energie') ? 'energy' : 'mood'} name={has('energie') ? 'Énergie' : 'Humeur'} domain={[1, 5]} color="var(--lavender)" />
            </ChartCard>
          )}
          {has('sommeil') && (
            <ChartCard title="Sommeil" subtitle="Heures par nuit" empty={!chrono.some((e) => e.sleepHours)}>
              <SimpleLine data={chrono} x="label" y="sleepHours" name="Sommeil" unit=" h" />
            </ChartCard>
          )}
          {has('mensurations') && (
            <ChartCard title="Tour de taille" subtitle="cm" empty={!chrono.some((e) => e.waistCm)}>
              <SimpleLine data={chrono} x="label" y="waistCm" name="Tour de taille" unit=" cm" color="var(--sand)" />
            </ChartCard>
          )}
          {has('poids') && (
            <ChartCard title="Poids" subtitle="kg — une donnée parmi d’autres" empty={!chrono.some((e) => e.weightKg)}>
              <SimpleLine data={chrono} x="label" y="weightKg" name="Poids" unit=" kg" color="var(--sand)" />
            </ChartCard>
          )}
          <SectionTitle>Historique</SectionTitle>
          <div className="space-y-2.5">
            {entries.map((e) => (
              <EntryCard
                key={e.id}
                e={e}
                show={p.bodyMetrics}
                onDelete={async () => {
                  if (await confirm({ title: 'Supprimer cette entrée ?', confirmLabel: 'Supprimer', danger: true })) {
                    if (e.photoId) await db.photos.delete(e.photoId)
                    await db.body.delete(e.id)
                  }
                }}
              />
            ))}
          </div>
        </div>
      )}

      <Card className="mt-8">
        <Toggle label="Suivi corporel activé" description="Désactiver masque cet espace (vos données sont conservées)." checked onChange={() => saveProfile({ bodyTrackingEnabled: false })} />
        <Button
          variant="danger"
          size="sm"
          className="mt-2"
          onClick={async () => {
            if (await confirm({ title: 'Effacer tout le suivi corporel ?', text: 'Toutes les entrées et photos de progression seront supprimées définitivement.', confirmLabel: 'Tout effacer', danger: true })) {
              await db.body.clear()
              await db.photos.where('kind').equals('progression').delete()
              toast('Suivi corporel effacé')
            }
          }}
        >
          Effacer toutes ces données
        </Button>
      </Card>

      <EntrySheet open={open} onClose={() => setOpen(false)} metrics={p.bodyMetrics} />
    </main>
  )
}

function EntryCard({ e, show, onDelete }: { e: BodyEntry; show: BodyMetric[]; onDelete: () => void }) {
  const photo = useLiveQuery(() => (e.photoId ? db.photos.get(e.photoId) : undefined), [e.photoId])
  const url = useBlobUrl(photo?.blob)
  const parts: string[] = []
  if (show.includes('energie') && e.energy) parts.push(`Énergie ${SCALE[e.energy - 1]}`)
  if (show.includes('humeur') && e.mood) parts.push(`Humeur ${SCALE[e.mood - 1]}`)
  if (show.includes('sommeil') && e.sleepHours) parts.push(`Sommeil ${e.sleepHours} h`)
  if (show.includes('mensurations')) {
    if (e.waistCm) parts.push(`Taille ${e.waistCm} cm`)
    if (e.hipsCm) parts.push(`Hanches ${e.hipsCm} cm`)
    if (e.thighCm) parts.push(`Cuisse ${e.thighCm} cm`)
    if (e.armCm) parts.push(`Bras ${e.armCm} cm`)
  }
  if (show.includes('poids') && e.weightKg) parts.push(`${e.weightKg} kg`)
  return (
    <Card className="flex gap-3 p-3">
      {url && show.includes('photos') && <img src={url} alt="Photo de progression" className="h-20 w-16 shrink-0 rounded-xl object-cover" />}
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{formatShortDate(e.date + 'T12:00')}</p>
        <p className="text-sm text-muted">{parts.join(' · ') || 'Entrée sans mesure affichée'}</p>
        {e.note && <p className="mt-1 text-sm">{e.note}</p>}
      </div>
      <button type="button" aria-label="Supprimer" className="self-start p-2 text-muted" onClick={onDelete}>
        <Trash2 size={16} />
      </button>
    </Card>
  )
}

function EntrySheet({ open, onClose, metrics }: { open: boolean; onClose: () => void; metrics: BodyMetric[] }) {
  const [e, setE] = useState<Partial<BodyEntry>>({ date: dayKey() })
  const [photo, setPhoto] = useState<Blob | undefined>()
  const { toast } = useUI()
  const num = (k: keyof BodyEntry) => ({
    inputMode: 'decimal' as const,
    className: inputClass,
    value: (e[k] as number | undefined) ?? '',
    onChange: (ev: React.ChangeEvent<HTMLInputElement>) => setE({ ...e, [k]: parseDecimal(ev.target.value) }),
  })
  const scale = (k: 'energy' | 'mood', label: string) => (
    <div>
      <p className="mb-1.5 text-sm font-semibold">{label}</p>
      <div className="grid grid-cols-5 gap-2">
        {SCALE.map((s, i) => (
          <button key={i} type="button" aria-pressed={e[k] === i + 1} onClick={() => setE({ ...e, [k]: e[k] === i + 1 ? undefined : i + 1 })} className={cx('h-12 rounded-2xl border text-2xl', e[k] === i + 1 ? 'border-sage-strong bg-sage-soft' : 'border-line')}>
            {s}
          </button>
        ))}
      </div>
    </div>
  )
  const save = async () => {
    let photoId: string | undefined
    if (photo) {
      photoId = uid('ph_')
      await db.photos.put({ id: photoId, kind: 'progression', date: new Date().toISOString(), blob: photo })
    }
    await db.body.put({ id: uid('b_'), date: e.date ?? dayKey(), ...e, photoId } as BodyEntry)
    setE({ date: dayKey() })
    setPhoto(undefined)
    onClose()
    toast('Entrée enregistrée')
  }
  return (
    <Sheet open={open} onClose={onClose} title="Nouvelle entrée" footer={<Button block size="lg" onClick={save}>Enregistrer</Button>}>
      <div className="space-y-4 py-1">
        <Field label="Date">
          <input type="date" className={inputClass} value={e.date} onChange={(ev) => setE({ ...e, date: ev.target.value })} />
        </Field>
        {metrics.includes('energie') && scale('energy', 'Niveau d’énergie')}
        {metrics.includes('humeur') && scale('mood', 'Humeur')}
        {metrics.includes('sommeil') && (
          <Field label="Sommeil (heures)">
            <input {...num('sleepHours')} />
          </Field>
        )}
        {metrics.includes('mensurations') && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Tour de taille (cm)"><input {...num('waistCm')} /></Field>
            <Field label="Tour de hanches (cm)"><input {...num('hipsCm')} /></Field>
            <Field label="Tour de cuisse (cm)"><input {...num('thighCm')} /></Field>
            <Field label="Tour de bras (cm)"><input {...num('armCm')} /></Field>
          </div>
        )}
        {metrics.includes('poids') && (
          <Field label="Poids (kg)">
            <input {...num('weightKg')} />
          </Field>
        )}
        {metrics.includes('photos') && (
          <div className="flex items-center gap-3">
            <PhotoInput label={photo ? 'Photo ajoutée ✓' : 'Photo de progression'} onPhoto={setPhoto} />
            <span className="text-xs text-muted">Stockée uniquement sur cet appareil</span>
          </div>
        )}
        <Field label="Note">
          <textarea className={inputClass} value={e.note ?? ''} onChange={(ev) => setE({ ...e, note: ev.target.value })} placeholder="Facultatif" />
        </Field>
        <p className="text-xs text-muted">Tous les champs sont facultatifs.</p>
      </div>
    </Sheet>
  )
}
