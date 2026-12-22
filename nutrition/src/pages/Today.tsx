import { ChevronLeft, ChevronRight, Copy, Droplets, Dumbbell, Milk, Minus, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { DaySummary, NutrLine } from '../components/food'
import { Badge, Button, Card, cx, IconButton, inputClass, PageHeader, Sheet, Toggle, useUI } from '../components/ui'
import type { MealSlot } from '../data/types'
import { db } from '../db/db'
import type { Entry } from '../db/models'
import { ALL_SLOTS, SLOT_EMOJI, SLOT_LABEL } from '../engine/menu'
import { computeTargets } from '../engine/targets'
import { useDay, useEntries, useProfile } from '../hooks/data'
import { copyDay, patchDay, scaleEntry, setWater, totalsOf, updateEntryGrams } from '../lib/actions'
import { addDays, dayKey, formatLongDate, fromDayKey, greeting } from '../lib/dates'
import { parseDecimal } from '../lib/format'

export default function Today() {
  const [params, setParams] = useSearchParams()
  const date = params.get('date') ?? dayKey()
  const profile = useProfile()
  const entries = useEntries(date)
  const day = useDay(date)
  const nav = useNavigate()
  const { toast, confirm } = useUI()
  const [edit, setEdit] = useState<Entry | null>(null)

  const totals = useMemo(() => totalsOf(entries ?? []), [entries])
  if (!profile || !entries || !day) return null
  const targets = computeTargets(profile, !!day.training)
  const isToday = date === dayKey()
  const go = (d: number) => setParams({ date: dayKey(addDays(fromDayKey(date), d)) }, { replace: true })
  const dairy = entries.reduce((a, e) => a + (e.dairyCount ?? (e.dairy ? 1 : 0)), 0)
  const slots: MealSlot[] = profile.meals === 3 && !entries.some((e) => e.meal === 'collation') ? ALL_SLOTS.filter((s) => s !== 'collation') : ALL_SLOTS
  const glass = 250
  const waterPct = Math.min(1, day.waterMl / profile.waterGoalMl)

  return (
    <main className="pb-nav px-5">
      <PageHeader
        title={isToday ? `${greeting()}${profile.firstName ? `, ${profile.firstName}` : ''}` : 'Journal'}
        subtitle={formatLongDate(fromDayKey(date))}
        right={
          <div className="flex">
            <IconButton label="Jour précédent" onClick={() => go(-1)}>
              <ChevronLeft size={22} />
            </IconButton>
            <IconButton label="Jour suivant" onClick={() => go(1)} disabled={isToday}>
              <ChevronRight size={22} />
            </IconButton>
          </div>
        }
      />
      {!isToday && (
        <button type="button" className="-mt-2 mb-2 text-sm font-semibold text-sage-strong" onClick={() => setParams({}, { replace: true })}>
          Revenir à aujourd’hui
        </button>
      )}

      <Card className="animate-fade-up p-5">
        <DaySummary totals={totals} targets={targets} showKcal={profile.showKcal} />
        <div className="mt-4 flex flex-wrap gap-1.5">
          <Badge tone="neutral">Fibres {Math.round(totals.fiber)}/{targets.fiber} g</Badge>
          {profile.dairyMode !== 'libre' && (
            <Badge tone={profile.dairyMode === 'limiter' && dairy > profile.dairyMax ? 'lavender' : 'neutral'}>
              <Milk size={12} /> Laitiers {dairy}
              {profile.dairyMode === 'limiter' ? `/${profile.dairyMax}` : ''}
            </Badge>
          )}
          {!targets.complete && (
            <button type="button" onClick={() => nav('/profil')}>
              <Badge tone="sand">Objectifs moyens · compléter mon profil</Badge>
            </button>
          )}
        </div>
      </Card>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <Card className="p-3.5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-sm font-semibold">
              <Droplets size={16} className="text-lavender" /> Eau
            </span>
            <span className="text-xs text-muted tabular-nums">
              {(day.waterMl / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} / {(profile.waterGoalMl / 1000).toLocaleString('fr-FR')} L
            </span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2">
            <div className="h-full rounded-full bg-lavender transition-all" style={{ width: `${waterPct * 100}%` }} />
          </div>
          <div className="mt-2.5 flex items-center justify-between">
            <IconButton label="Retirer un verre" className="h-10 w-10 bg-surface-2" onClick={() => setWater(date, day.waterMl - glass)}>
              <Minus size={16} />
            </IconButton>
            <span className="text-xs text-muted">verre 25 cl</span>
            <IconButton label="Ajouter un verre d’eau" className="h-10 w-10 bg-lavender-soft" onClick={() => setWater(date, day.waterMl + glass)}>
              <Plus size={16} />
            </IconButton>
          </div>
        </Card>
        <Card className="flex flex-col justify-between p-3.5">
          <span className="flex items-center gap-1.5 text-sm font-semibold">
            <Dumbbell size={16} className="text-sage-strong" /> Jour de sport
          </span>
          <div className="-my-1">
            <Toggle label={<span className="text-sm text-muted">{day.training ? `+150 kcal ajoutées` : 'Séance prévue ?'}</span>} checked={!!day.training} onChange={(v) => patchDay(date, { training: v })} />
          </div>
        </Card>
      </div>

      {slots.map((slot) => {
        const list = entries.filter((e) => e.meal === slot)
        const t = totalsOf(list)
        return (
          <section key={slot} className="mt-5">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold">
                {SLOT_EMOJI[slot]} {SLOT_LABEL[slot]}
              </h2>
              {list.length > 0 && <span className="text-sm text-muted tabular-nums">{Math.round(t.kcal)} kcal</span>}
            </div>
            <Card className="divide-y divide-line/60 p-0">
              {list.map((e) => (
                <button key={e.id} type="button" onClick={() => setEdit(e)} className="flex w-full items-center gap-3 px-4 py-3 text-left">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">
                      {e.name} {e.dairy && <Milk size={13} className="inline text-lavender" />}
                    </span>
                    <span className="block text-xs text-muted">
                      {e.grams ? `${Math.round(e.grams)} g · ` : e.qtyLabel ? `${e.qtyLabel} · ` : ''}
                      <NutrLine n={e.totals} />
                    </span>
                  </span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => nav(`/ajouter?repas=${slot}&date=${date}`)}
                className="flex w-full items-center gap-2 px-4 py-3.5 text-left font-semibold text-sage-strong"
                aria-label={`Ajouter au ${SLOT_LABEL[slot].toLowerCase()}`}
              >
                <Plus size={18} /> Ajouter
              </button>
            </Card>
          </section>
        )
      })}

      <div className="mt-5 flex flex-wrap gap-2">
        <Button
          variant="secondary"
          size="sm"
          icon={<Copy size={15} />}
          onClick={async () => {
            const n = await copyDay(dayKey(addDays(fromDayKey(date), -1)), date)
            toast(n ? `${n} aliment(s) copié(s) depuis la veille` : 'Rien à copier pour la veille')
          }}
        >
          Copier la journée d’hier
        </Button>
      </div>

      <label className="mt-5 block">
        <span className="mb-1.5 block font-display text-lg font-semibold">Note du jour</span>
        <textarea
          key={date}
          className={inputClass + ' min-h-20'}
          defaultValue={day.note ?? ''}
          placeholder="Ressenti, faim, énergie… (facultatif)"
          onBlur={(e) => patchDay(date, { note: e.target.value.trim() || undefined })}
        />
      </label>

      <EditEntrySheet
        entry={edit}
        onClose={() => setEdit(null)}
        onDelete={async (e) => {
          if (await confirm({ title: 'Retirer cet aliment ?', text: e.name, confirmLabel: 'Retirer', danger: true })) {
            await db.entries.delete(e.id)
            setEdit(null)
          }
        }}
      />
    </main>
  )
}

function EditEntrySheet({ entry, onClose, onDelete }: { entry: Entry | null; onClose: () => void; onDelete: (e: Entry) => void }) {
  const [v, setV] = useState('')
  const [slot, setSlot] = useState<MealSlot | null>(null)
  if (!entry) return <Sheet open={false} onClose={onClose}>{null}</Sheet>
  const isGrams = !!entry.per100 && !!entry.grams
  const save = async () => {
    const n = parseDecimal(v)
    if (n && n > 0) {
      if (isGrams) await updateEntryGrams(entry, n)
      else await scaleEntry(entry, n, n === 1 ? '1 portion' : `${n.toLocaleString('fr-FR')} portions`)
    }
    if (slot && slot !== entry.meal) await db.entries.update(entry.id, { meal: slot })
    setV('')
    setSlot(null)
    onClose()
  }
  return (
    <Sheet
      open={!!entry}
      onClose={() => (setV(''), setSlot(null), onClose())}
      title={entry.name}
      footer={
        <div className="flex gap-3">
          <Button variant="danger" size="lg" icon={<Trash2 size={18} />} onClick={() => onDelete(entry)}>
            Retirer
          </Button>
          <Button block size="lg" onClick={save}>
            Enregistrer
          </Button>
        </div>
      }
    >
      <div className="space-y-4 pb-2">
        <p className="text-sm text-muted">
          <NutrLine n={entry.totals} />
        </p>
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">{isGrams ? 'Quantité (g)' : 'Multiplier la portion par'}</span>
          <input className={inputClass} inputMode="decimal" placeholder={isGrams ? String(entry.grams) : '1'} value={v} onChange={(e) => setV(e.target.value)} />
        </label>
        <div>
          <p className="mb-1.5 text-sm font-semibold">Repas</p>
          <div className="grid grid-cols-2 gap-2">
            {ALL_SLOTS.map((s) => (
              <button key={s} type="button" onClick={() => setSlot(s)} className={cx('rounded-2xl border px-3 py-2.5 text-sm font-semibold', (slot ?? entry.meal) === s ? 'border-sage-strong bg-sage-soft' : 'border-line')}>
                {SLOT_LABEL[s]}
              </button>
            ))}
          </div>
        </div>
      </div>
    </Sheet>
  )
}
