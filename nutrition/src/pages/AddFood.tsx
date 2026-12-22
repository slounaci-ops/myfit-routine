import { ChevronLeft, Loader2, ScanBarcode, Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { AnalysisCard, FoodIcon, NutrLine, QuantitySheet, type QtyTarget } from '../components/food'
import { Scanner } from '../components/Scanner'
import { Button, Card, Chip, cx, Field, IconButton, inputClass, Segmented, Toggle, useUI } from '../components/ui'
import { FOODS, getFood } from '../data/foods'
import { RECIPES } from '../data/recipes'
import type { MealSlot } from '../data/types'
import { db } from '../db/db'
import type { CustomFood, Entry } from '../db/models'
import { ALL_SLOTS, SLOT_LABEL } from '../engine/menu'
import { recipeNutr } from '../engine/nutrition'
import { fetchProduct, ProductNotFound } from '../engine/openfoodfacts'
import { foodBlockReasons, normalize, recipeAllowed } from '../engine/restrictions'
import { useCustomFoods, useEntries, useProfile } from '../hooks/data'
import { addEntry, addFoodEntry, addRecipeEntry, recentRefs, saveCustomFood } from '../lib/actions'
import { dayKey } from '../lib/dates'
import { parseDecimal } from '../lib/format'

type Tab = 'chercher' | 'recents' | 'scanner' | 'creer'

export default function AddFood() {
  const [params] = useSearchParams()
  const nav = useNavigate()
  const { toast } = useUI()
  const profile = useProfile()
  const custom = useCustomFoods()
  const date = params.get('date') ?? dayKey()
  const entries = useEntries(date)
  const [meal, setMeal] = useState<MealSlot>((params.get('repas') as MealSlot) ?? 'dejeuner')
  const [tab, setTab] = useState<Tab>((params.get('onglet') as Tab) ?? 'chercher')
  const [q, setQ] = useState('')
  const [qty, setQty] = useState<QtyTarget | null>(null)
  const [recents, setRecents] = useState<Entry[]>([])
  const [scan, setScan] = useState<{ state: 'idle' | 'loading' | 'found' | 'notfound' | 'error'; code?: string; product?: CustomFood; message?: string }>({ state: 'idle' })

  useEffect(() => {
    void recentRefs().then(setRecents)
  }, [])

  const results = useMemo(() => {
    if (!profile) return { foods: [], hidden: 0, mine: [], recipes: [] }
    const n = normalize(q)
    const match = (s: string) => !n || normalize(s).includes(n)
    const foodsAll = FOODS.filter((f) => match(f.name))
    const foods = foodsAll.filter((f) => foodBlockReasons(f, profile.banned).length === 0)
    return {
      foods: n ? foods : foods.slice(0, 40),
      hidden: foodsAll.length - foods.length,
      mine: (custom ?? []).filter((f) => match(`${f.name} ${f.brand ?? ''}`)),
      recipes: n ? RECIPES.filter((r) => match(r.name) && recipeAllowed(r, { banned: profile.banned, dairyMode: 'libre' })) : [],
    }
  }, [q, profile, custom])

  if (!profile || !entries) return null
  const dairyToday = entries.reduce((a, e) => a + (e.dairyCount ?? (e.dairy ? 1 : 0)), 0)

  const added = (name: string) => {
    toast(`${name} ajouté au ${SLOT_LABEL[meal].toLowerCase()}`)
    void recentRefs().then(setRecents)
  }

  const onCode = async (code: string) => {
    setScan({ state: 'loading', code })
    const existing = await db.foods.where('barcode').equals(code).first()
    try {
      const p = await fetchProduct(code, profile.banned)
      const saved = await saveCustomFood({ ...p, id: existing?.id })
      setScan({ state: 'found', code, product: saved })
    } catch (e) {
      if (existing) return setScan({ state: 'found', code, product: existing, message: 'Hors connexion : fiche enregistrée lors d’un précédent scan.' })
      if (e instanceof ProductNotFound) setScan({ state: 'notfound', code })
      else setScan({ state: 'error', code, message: navigator.onLine ? 'Le service Open Food Facts ne répond pas. Réessayez ou créez le produit à la main.' : 'Pas de connexion internet : le scan a besoin du réseau. Vous pouvez créer le produit à la main.' })
    }
  }

  const readdRecent = async (e: Entry) => {
    if (e.source === 'base' && e.refId && getFood(e.refId)) return setQty({ kind: 'base', food: getFood(e.refId)! })
    if ((e.source === 'perso' || e.source === 'scan') && e.refId) {
      const f = await db.foods.get(e.refId)
      if (f) return setQty({ kind: 'custom', food: f })
    }
    await addEntry({ date, meal, name: e.name, grams: e.grams, qtyLabel: e.qtyLabel, per100: e.per100, totals: e.totals, dairy: e.dairy, dairyCount: e.dairyCount, source: e.source, refId: e.refId })
    added(e.name)
  }

  return (
    <main className="pt-safe px-5 pb-[calc(env(safe-area-inset-bottom)+2rem)]">
      <header className="sticky top-0 z-20 -mx-5 bg-bg/90 px-5 pb-3 pt-2 backdrop-blur-xl">
        <div className="flex items-center gap-2">
          <IconButton label="Retour" className="-ml-2" onClick={() => nav(`/?date=${date}`)}>
            <ChevronLeft size={26} />
          </IconButton>
          <h1 className="flex-1 font-display text-2xl font-semibold">Ajouter</h1>
          <Button size="sm" variant="soft" onClick={() => nav(`/?date=${date}`)}>
            Terminé
          </Button>
        </div>
        <div className="no-scrollbar -mx-5 mt-2 flex gap-2 overflow-x-auto px-5">
          {ALL_SLOTS.map((s) => (
            <Chip key={s} selected={meal === s} onClick={() => setMeal(s)} className="shrink-0">
              {SLOT_LABEL[s]}
            </Chip>
          ))}
        </div>
        <Segmented
          className="mt-3"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'chercher', label: 'Chercher' },
            { value: 'recents', label: 'Récents' },
            { value: 'scanner', label: <span className="inline-flex items-center gap-1"><ScanBarcode size={15} />Scanner</span> },
            { value: 'creer', label: 'Créer' },
          ]}
        />
      </header>

      {tab === 'chercher' && (
        <div>
          <div className="relative">
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
            <input autoFocus className={inputClass + ' pl-11'} type="search" placeholder="Poulet, riz, yaourt, couscous…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher un aliment" />
          </div>
          {results.hidden > 0 && <p className="mt-2 text-xs text-muted">{results.hidden} aliment(s) masqué(s) car ils contiennent un ingrédient que vous avez banni.</p>}
          {results.recipes.length > 0 && (
            <Section title="Recettes">
              {results.recipes.map((r) => (
                <Row key={r.id} icon={<span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sage-soft text-xl">🍲</span>} title={r.name} sub={<NutrLine n={recipeNutr(r)} />} onClick={async () => (await addRecipeEntry(date, meal, r.id, 1), added(r.name))} cta="+ 1 portion" />
              ))}
            </Section>
          )}
          {results.mine.length > 0 && (
            <Section title="Mes aliments & produits scannés">
              {results.mine.map((f) => (
                <Row key={f.id} icon={<FoodIcon />} title={f.name} sub={`${f.brand ? f.brand + ' · ' : ''}${f.per100.kcal} kcal / 100 g`} onClick={() => setQty({ kind: 'custom', food: f })} />
              ))}
            </Section>
          )}
          <Section title={q ? 'Aliments' : 'Aliments courants'}>
            {results.foods.map((f) => (
              <Row key={f.id} icon={<FoodIcon food={f} />} title={f.name} sub={`${f.per100.kcal} kcal / 100 ${f.liquid ? 'ml' : 'g'}${f.dairy ? ' · laitier' : ''}${f.meat ? ' · halal' : ''}`} onClick={() => setQty({ kind: 'base', food: f })} />
            ))}
            {!results.foods.length && !results.mine.length && (
              <div className="py-6 text-center text-muted">
                <p>Aucun résultat.</p>
                <Button variant="soft" className="mt-3" onClick={() => setTab('scanner')}>
                  Scanner le produit
                </Button>
              </div>
            )}
          </Section>
        </div>
      )}

      {tab === 'recents' && (
        <div className="space-y-2.5">
          {recents.length ? (
            recents.map((e) => <Row key={e.id} icon={<FoodIcon food={e.refId ? getFood(e.refId) : undefined} />} title={e.name} sub={<>{e.grams ? `${Math.round(e.grams)} g · ` : e.qtyLabel ? `${e.qtyLabel} · ` : ''}<NutrLine n={e.totals} /></>} onClick={() => readdRecent(e)} />)
          ) : (
            <p className="py-10 text-center text-muted">Vos aliments récents apparaîtront ici.</p>
          )}
        </div>
      )}

      {tab === 'scanner' && (
        <div className="space-y-4">
          {scan.state !== 'found' && <Scanner onCode={onCode} />}
          {scan.state === 'loading' && (
            <p className="flex items-center justify-center gap-2 text-muted">
              <Loader2 className="animate-spin" size={18} /> Recherche du produit {scan.code}…
            </p>
          )}
          {(scan.state === 'notfound' || scan.state === 'error') && (
            <Card className="space-y-3">
              <p className="font-semibold">{scan.state === 'notfound' ? `Produit ${scan.code} introuvable dans Open Food Facts.` : scan.message}</p>
              <Button variant="soft" onClick={() => setTab('creer')}>
                Le créer à partir de l’étiquette
              </Button>
            </Card>
          )}
          {scan.state === 'found' && scan.product && (
            <Card className="space-y-3">
              <div className="flex gap-3">
                {scan.product.imageUrl && navigator.onLine ? <img src={scan.product.imageUrl} alt="" className="h-20 w-20 shrink-0 rounded-2xl bg-white object-contain" /> : <FoodIcon />}
                <div className="min-w-0">
                  <p className="font-semibold leading-snug">{scan.product.name}</p>
                  {scan.product.brand && <p className="text-sm text-muted">{scan.product.brand}</p>}
                  <p className="mt-1 text-sm">
                    Pour 100 g : <NutrLine n={scan.product.per100} />
                  </p>
                </div>
              </div>
              {scan.message && <p className="text-xs text-muted">{scan.message}</p>}
              {scan.product.analysis && <AnalysisCard a={scan.product.analysis} />}
              {scan.product.ingredientsText && (
                <details className="text-sm">
                  <summary className="cursor-pointer font-semibold">Liste des ingrédients</summary>
                  <p className="mt-1 text-muted">{scan.product.ingredientsText}</p>
                </details>
              )}
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => setScan({ state: 'idle' })}>
                  Scanner un autre
                </Button>
                <Button block onClick={() => setQty({ kind: 'custom', food: scan.product! })}>
                  Ajouter au journal
                </Button>
              </div>
              <p className="text-xs text-muted">Données : Open Food Facts (licence ODbL), enregistrées dans « Mes aliments ».</p>
            </Card>
          )}
        </div>
      )}

      {tab === 'creer' && (
        <CreateFood
          barcode={scan.code}
          onCreated={(f) => {
            toast('Aliment enregistré dans « Mes aliments »')
            setQty({ kind: 'custom', food: f })
          }}
        />
      )}

      <QuantitySheet
        target={qty}
        profile={profile}
        dairyToday={dairyToday}
        onClose={() => setQty(null)}
        onAdd={async (g) => {
          if (!qty) return
          await addFoodEntry(date, meal, qty.kind === 'base' ? { kind: 'base', id: qty.food.id } : { kind: 'custom', food: qty.food }, g)
          added(qty.food.name)
          setQty(null)
        }}
      />
    </main>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-4">
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-muted">{title}</h2>
      <div className="space-y-2">{children}</div>
    </section>
  )
}

function Row({ icon, title, sub, onClick, cta }: { icon: React.ReactNode; title: string; sub: React.ReactNode; onClick: () => void; cta?: string }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 rounded-3xl border border-line/60 bg-surface p-2.5 pr-3.5 text-left shadow-soft transition active:scale-[0.99]">
      {icon}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{title}</span>
        <span className="block truncate text-xs text-muted">{sub}</span>
      </span>
      <span className={cx('shrink-0 rounded-full bg-sage-soft px-3 py-1.5 text-sm font-semibold text-sage-strong')}>{cta ?? '+'}</span>
    </button>
  )
}

function CreateFood({ barcode, onCreated }: { barcode?: string; onCreated: (f: CustomFood) => void }) {
  const [v, setV] = useState({ name: '', brand: '', kcal: '', p: '', c: '', f: '', fiber: '', portion: '', code: barcode ?? '' })
  const [dairy, setDairy] = useState(false)
  const n = (s: string) => parseDecimal(s) ?? 0
  const valid = v.name.trim() && parseDecimal(v.kcal) !== undefined
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value })
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!valid) return
        const f = await saveCustomFood({
          name: v.name.trim(),
          brand: v.brand.trim() || undefined,
          barcode: v.code.replace(/\D/g, '') || undefined,
          per100: { kcal: n(v.kcal), p: n(v.p), c: n(v.c), f: n(v.f), fiber: n(v.fiber) },
          dairy,
          portionG: parseDecimal(v.portion),
          source: 'perso',
        })
        onCreated(f)
      }}
    >
      <p className="text-sm text-muted">Recopiez le tableau nutritionnel de l’emballage (valeurs pour 100 g ou 100 ml).</p>
      <Field label="Nom">
        <input className={inputClass} value={v.name} onChange={set('name')} placeholder="Ex. Galettes de sarrasin" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Marque">
          <input className={inputClass} value={v.brand} onChange={set('brand')} placeholder="Facultatif" />
        </Field>
        <Field label="Portion (g)">
          <input className={inputClass} inputMode="decimal" value={v.portion} onChange={set('portion')} placeholder="Facultatif" />
        </Field>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Énergie (kcal)">
          <input className={inputClass} inputMode="decimal" value={v.kcal} onChange={set('kcal')} aria-label="Calories pour 100 g" />
        </Field>
        <Field label="Protéines (g)">
          <input className={inputClass} inputMode="decimal" value={v.p} onChange={set('p')} />
        </Field>
        <Field label="Glucides (g)">
          <input className={inputClass} inputMode="decimal" value={v.c} onChange={set('c')} />
        </Field>
        <Field label="Lipides (g)">
          <input className={inputClass} inputMode="decimal" value={v.f} onChange={set('f')} />
        </Field>
        <Field label="Fibres (g)">
          <input className={inputClass} inputMode="decimal" value={v.fiber} onChange={set('fiber')} />
        </Field>
        <Field label="Code-barres">
          <input className={inputClass} inputMode="numeric" value={v.code} onChange={set('code')} placeholder="—" />
        </Field>
      </div>
      <Toggle label="Contient des produits laitiers" checked={dairy} onChange={setDairy} />
      <Button type="submit" block size="lg" disabled={!valid}>
        Enregistrer et ajouter
      </Button>
    </form>
  )
}
