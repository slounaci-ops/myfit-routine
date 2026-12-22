import { AlertTriangle, CheckCircle2, CircleAlert, Clock, Milk, ShieldCheck, XCircle } from 'lucide-react'
import { useMemo, useState } from 'react'
import { CATEGORY_EMOJI, getFood } from '../data/foods'
import { getRecipe } from '../data/recipes'
import type { Food, Nutr } from '../data/types'
import type { CustomFood, ProductAnalysis, Profile } from '../db/models'
import { forGrams, recipeNutr, scaledIngredients } from '../engine/nutrition'
import type { Targets } from '../engine/targets'
import { parseDecimal } from '../lib/format'
import { Badge, Button, Chip, cx, inputClass, ProgressRing, Sheet } from './ui'

const fmt = (n: number, d = 0) => n.toLocaleString('fr-FR', { maximumFractionDigits: d })

export function MacroBar({ label, value, target, color }: { label: string; value: number; target: number; color: string }) {
  const pct = target ? Math.min(1, value / target) : 0
  return (
    <div className="min-w-0 flex-1">
      <div className="flex items-baseline justify-between gap-1 text-xs">
        <span className="font-semibold">{label}</span>
        <span className="text-muted tabular-nums">
          {fmt(value)}/{fmt(target)} g
        </span>
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface-2">
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct * 100}%`, background: color }} />
      </div>
    </div>
  )
}

export function DaySummary({ totals, targets, showKcal }: { totals: Nutr; targets: Targets; showKcal: boolean }) {
  const left = targets.kcal - totals.kcal
  return (
    <div>
      <div className="flex items-center gap-5">
        <ProgressRing value={totals.kcal / targets.kcal} size={118} stroke={11} color={totals.kcal > targets.kcal * 1.1 ? 'var(--lavender)' : 'var(--sage-strong)'}>
          <div className="text-center leading-tight">
            {showKcal ? (
              <>
                <span className="block font-display text-[26px] font-semibold tabular-nums">{fmt(totals.kcal)}</span>
                <span className="text-[11px] text-muted">sur {fmt(targets.kcal)} kcal</span>
              </>
            ) : (
              <span className="font-display text-2xl font-semibold">{Math.round((totals.kcal / targets.kcal) * 100)} %</span>
            )}
          </div>
        </ProgressRing>
        <div className="min-w-0 flex-1 space-y-2.5">
          <p className="text-[15px] font-medium leading-snug">
            {totals.kcal === 0
              ? 'Votre journée commence, rien ne presse.'
              : left > 150
                ? showKcal
                  ? `Encore environ ${fmt(left)} kcal pour aujourd’hui.`
                  : 'Il vous reste de la place pour la suite de la journée.'
                : left >= -150
                  ? 'Objectif du jour atteint 🌿'
                  : 'Un peu au-dessus aujourd’hui : aucun souci, ça s’équilibre sur la semaine.'}
          </p>
          <MacroBar label="Protéines" value={totals.p} target={targets.p} color="var(--sage-strong)" />
          <MacroBar label="Glucides" value={totals.c} target={targets.c} color="var(--sand)" />
          <MacroBar label="Lipides" value={totals.f} target={targets.f} color="var(--lavender)" />
        </div>
      </div>
    </div>
  )
}

export function NutrLine({ n, className }: { n: Nutr; className?: string }) {
  return (
    <span className={cx('tabular-nums', className)}>
      {fmt(n.kcal)} kcal · P {fmt(n.p, 1)} · G {fmt(n.c, 1)} · L {fmt(n.f, 1)}
    </span>
  )
}

export function FoodIcon({ food }: { food?: Food }) {
  return <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sand-soft text-xl">{food ? CATEGORY_EMOJI[food.category] : '🛒'}</span>
}

export function HalalBadge({ a }: { a: ProductAnalysis }) {
  if (a.halal === 'haram') return <Badge tone="rose"><XCircle size={13} /> Non halal</Badge>
  if (a.halal === 'label') return <Badge tone="sage"><ShieldCheck size={13} /> Label halal</Badge>
  if (a.halal === 'verifier') return <Badge tone="sand"><CircleAlert size={13} /> À vérifier</Badge>
  return <Badge tone="sage"><CheckCircle2 size={13} /> Aucun ingrédient interdit détecté</Badge>
}

export function AnalysisCard({ a }: { a: ProductAnalysis }) {
  const bad = a.halal === 'haram' || a.bannedHits.length > 0
  return (
    <div className={cx('space-y-2 rounded-2xl p-3.5 text-sm', bad ? 'bg-rose-soft' : a.halal === 'verifier' || a.bannedWarnings.length ? 'bg-sand-soft' : 'bg-sage-soft')}>
      <div className="flex flex-wrap gap-1.5">
        <HalalBadge a={a} />
        {a.dairy && <Badge tone="lavender"><Milk size={13} /> Produit laitier</Badge>}
      </div>
      {a.halalReasons.map((r) => (
        <p key={r} className="flex gap-2">
          {a.halal === 'haram' ? <XCircle size={16} className="mt-0.5 shrink-0" /> : <AlertTriangle size={16} className="mt-0.5 shrink-0" />}
          {r}
        </p>
      ))}
      {a.bannedHits.map((r) => (
        <p key={r} className="flex gap-2 font-semibold">
          <XCircle size={16} className="mt-0.5 shrink-0" /> {r} — ingrédient que vous avez banni
        </p>
      ))}
      {a.bannedWarnings.map((r) => (
        <p key={r} className="flex gap-2">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" /> {r}
        </p>
      ))}
      <p className="text-xs opacity-75">Analyse automatique de la liste d’ingrédients publiée sur Open Food Facts : elle peut être incomplète. Le label halal reste la seule garantie.</p>
    </div>
  )
}

export type QtyTarget = { kind: 'base'; food: Food } | { kind: 'custom'; food: CustomFood }

/** Choix de la quantité avant ajout au journal */
export function QuantitySheet({
  target,
  onClose,
  onAdd,
  profile,
  dairyToday,
}: {
  target: QtyTarget | null
  onClose: () => void
  onAdd: (grams: number) => void
  profile: Profile
  dairyToday: number
}) {
  const [txt, setTxt] = useState('')
  const food = target?.food
  const portions = target?.kind === 'base' ? (target.food.portions ?? []) : target?.food.portionG ? [{ label: '1 portion', g: target.food.portionG }] : []
  const defaultG = portions[0]?.g ?? 100
  const grams = parseDecimal(txt) ?? defaultG
  const per100 = food?.per100
  const n = per100 ? forGrams(per100, grams) : undefined
  const isDairy = !!food?.dairy
  const liquid = !!(target?.food as { liquid?: boolean })?.liquid
  const check = target?.kind === 'base' ? target.food.check : undefined
  const analysis = target?.kind === 'custom' ? target.food.analysis : undefined
  return (
    <Sheet
      open={!!target}
      onClose={() => (setTxt(''), onClose())}
      title={food?.name}
      footer={
        <Button block size="lg" disabled={!grams} onClick={() => (onAdd(grams), setTxt(''))}>
          Ajouter {fmt(grams)} {liquid ? 'ml' : 'g'}
        </Button>
      }
    >
      {target && n && (
        <div className="space-y-4 pb-2">
          {target.kind === 'custom' && target.food.brand && <p className="-mt-2 text-sm text-muted">{target.food.brand}</p>}
          {portions.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {portions.map((p) => (
                <Chip key={p.label} selected={grams === p.g} onClick={() => setTxt(String(p.g))}>
                  {p.label} · {p.g} {liquid ? 'ml' : 'g'}
                </Chip>
              ))}
              <Chip selected={grams === 100 && !portions.some((p) => p.g === 100)} onClick={() => setTxt('100')}>
                100 {liquid ? 'ml' : 'g'}
              </Chip>
            </div>
          )}
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold">Quantité ({liquid ? 'ml' : 'grammes'})</span>
            <input className={inputClass + ' text-2xl font-semibold'} inputMode="decimal" placeholder={String(defaultG)} value={txt} onChange={(e) => setTxt(e.target.value)} aria-label="Quantité en grammes" />
          </label>
          <div className="grid grid-cols-4 gap-2 text-center">
            {[
              ['kcal', fmt(n.kcal)],
              ['Protéines', fmt(n.p, 1) + ' g'],
              ['Glucides', fmt(n.c, 1) + ' g'],
              ['Lipides', fmt(n.f, 1) + ' g'],
            ].map(([l, v]) => (
              <div key={l} className="rounded-2xl bg-surface p-2.5 shadow-soft">
                <p className="font-display text-lg font-semibold">{v}</p>
                <p className="text-[11px] text-muted">{l}</p>
              </div>
            ))}
          </div>
          {target.kind === 'base' && target.food.meat && <p className="rounded-2xl bg-sage-soft p-3 text-sm">🕌 Viande : à acheter certifiée halal.</p>}
          {check && <p className="rounded-2xl bg-sand-soft p-3 text-sm">⚠️ {check}</p>}
          {analysis && <AnalysisCard a={analysis} />}
          {isDairy && profile.dairyMode !== 'libre' && (
            <p className="rounded-2xl bg-lavender-soft p-3 text-sm">
              🥛 Produit laitier.{' '}
              {profile.dairyMode === 'eviter'
                ? 'Vous avez choisi de les éviter en ce moment — à vous de voir, sans culpabilité.'
                : dairyToday >= profile.dairyMax
                  ? `Vous en avez déjà pris ${dairyToday} aujourd’hui (repère : ${profile.dairyMax}). Une alternative végétale ?`
                  : `Aujourd’hui : ${dairyToday} sur ${profile.dairyMax} conseillé${profile.dairyMax > 1 ? 's' : ''}.`}
            </p>
          )}
          <p className="text-xs text-muted">Pour 100 {liquid ? 'ml' : 'g'} : <NutrLine n={per100!} /></p>
        </div>
      )}
    </Sheet>
  )
}

/** « ≈ 3,5 œufs » pour les aliments qui se comptent à l'unité */
function unitHint(f: Food, grams: number): string {
  const p = f.portions?.find((x) => /^1 /.test(x.label) && !/c\. à|poignée|portion|assiette|bol|verre|tasse|barquette|boîte|tranche|part/.test(x.label))
  if (!p) return ''
  const n = Math.round((grams / p.g) * 2) / 2
  if (n < 0.5 || n > 12) return ''
  return ` (≈ ${n.toLocaleString('fr-FR')} ${p.label.slice(2)}${n > 1 && !p.label.endsWith('s') ? 's' : ''})`
}

/** Détail d'une recette à l'échelle donnée */
export function RecipeSheet({ recipeId, scale, onClose, footer }: { recipeId: string | null; scale: number; onClose: () => void; footer?: React.ReactNode }) {
  const r = recipeId ? getRecipe(recipeId) : undefined
  const ings = useMemo(() => (r ? scaledIngredients(r, scale) : []), [r, scale])
  if (!r) return <Sheet open={false} onClose={onClose}>{null}</Sheet>
  const n = recipeNutr(r, scale)
  return (
    <Sheet open={!!r} onClose={onClose} title={r.name} footer={footer}>
      <div className="space-y-4 pb-2">
        <div className="flex flex-wrap gap-1.5">
          <Badge tone="lavender"><Clock size={12} /> {r.prepMin} min</Badge>
          {r.tags?.map((t) => <Badge key={t} tone="neutral">{t}</Badge>)}
        </div>
        <p className="rounded-2xl bg-surface p-3 text-sm shadow-soft">
          <NutrLine n={n} /> · fibres {fmt(n.fiber, 1)} g
        </p>
        <div>
          <p className="mb-2 font-semibold">Ingrédients (1 personne)</p>
          <ul className="space-y-1.5">
            {ings.map(({ foodId, grams }) => {
              const f = getFood(foodId)!
              return (
                <li key={foodId} className="flex justify-between gap-3 text-[15px]">
                  <span>
                    {f.name}
                    {f.meat && <span className="ml-1 text-xs text-sage-strong">· halal</span>}
                  </span>
                  <span className="shrink-0 tabular-nums text-muted">
                    {grams} {f.liquid ? 'ml' : 'g'}
                    {unitHint(f, grams)}
                  </span>
                </li>
              )
            })}
            {r.spices?.length ? <li className="text-sm text-muted">Assaisonnement : {r.spices.map((s) => getFood(s)?.name.toLowerCase() ?? s).join(', ')}, sel.</li> : null}
          </ul>
        </div>
        <div>
          <p className="mb-2 font-semibold">Préparation</p>
          <ol className="space-y-2">
            {r.steps.map((s, i) => (
              <li key={i} className="flex gap-3 text-[15px]">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sage-soft text-xs font-bold text-sage-strong">{i + 1}</span>
                {s}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </Sheet>
  )
}
