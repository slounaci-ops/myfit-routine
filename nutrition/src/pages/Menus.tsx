import { useLiveQuery } from 'dexie-react-hooks'
import { BookOpen, Check, RefreshCw, ShoppingBasket, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { NutrLine, RecipeSheet } from '../components/food'
import { Badge, Button, Card, Chip, cx, EmptyState, IconButton, PageHeader, Segmented, useUI } from '../components/ui'
import { getRecipe } from '../data/recipes'
import { db } from '../db/db'
import type { DayMenu, MenuMeal, Profile } from '../db/models'
import { generateDayMenu, generateWeekMenus, menuDairyCount, menuTotals, regenerateMeal, SLOT_EMOJI, SLOT_LABEL } from '../engine/menu'
import { recipeIsDairy, recipeNutr } from '../engine/nutrition'
import { computeTargets } from '../engine/targets'
import { useProfile } from '../hooks/data'
import { addRecipeEntry } from '../lib/actions'
import { addDays, dayKey, formatDayShort, fromDayKey } from '../lib/dates'

async function targetsFor(p: Profile, date: string) {
  const d = await db.days.get(date)
  return computeTargets(p, !!d?.training)
}

export default function Menus() {
  const profile = useProfile()
  const nav = useNavigate()
  const { toast, confirm } = useUI()
  const [view, setView] = useState<'jour' | 'semaine'>('jour')
  const [date, setDate] = useState(dayKey())
  const [recipe, setRecipe] = useState<MenuMeal | null>(null)
  const week = Array.from({ length: 7 }, (_, i) => dayKey(addDays(new Date(), i)))
  const menus = useLiveQuery(() => db.menus.where('date').anyOf(week).toArray(), [week.join()])
  const trainingDays = useLiveQuery(() => db.days.where('date').anyOf(week).toArray(), [week.join()])
  const eaten = useLiveQuery(() => db.entries.where('date').anyOf(week).filter((e) => e.source === 'recette').toArray(), [week.join()])
  if (!profile || !menus || !eaten) return null
  const menu = menus.find((m) => m.date === date)

  const genDay = async (d = date) => {
    const t = await targetsFor(profile, d)
    const recent = menus.filter((m) => m.date !== d).flatMap((m) => m.meals.map((x) => x.recipeId))
    await db.menus.put(generateDayMenu(profile, t, d, { recent }))
  }
  const genWeek = async () => {
    if (menus.length && !(await confirm({ title: 'Générer la semaine ?', text: 'Les menus des 7 prochains jours seront remplacés.', confirmLabel: 'Générer' }))) return
    const ts = await Promise.all(week.map((d) => targetsFor(profile, d)))
    await db.menus.bulkPut(generateWeekMenus(profile, (d) => ts[week.indexOf(d)], week))
    toast('Menus de la semaine prêts 🍽️')
  }
  const changeMeal = async (m: DayMenu, slot: MenuMeal['slot']) => {
    await db.menus.put(regenerateMeal(profile, await targetsFor(profile, m.date), m, slot))
  }
  const ate = async (d: string, m: MenuMeal) => {
    await addRecipeEntry(d, m.slot, m.recipeId, m.scale)
    toast(`Ajouté au journal du ${formatDayShort(fromDayKey(d)).toLowerCase()}`)
  }
  const isEaten = (d: string, m: MenuMeal) => eaten.some((e) => e.date === d && e.meal === m.slot && e.refId === `${m.recipeId}@${m.scale}`)

  return (
    <main className="pb-nav px-5">
      <PageHeader
        title="Menus"
        subtitle="Halal, sans cannelle ni coriandre, adaptés à vos besoins"
        right={
          <IconButton label="Liste de courses" className="bg-surface shadow-soft" onClick={() => nav('/courses')}>
            <ShoppingBasket size={20} />
          </IconButton>
        }
      />
      <Segmented
        value={view}
        onChange={setView}
        options={[
          { value: 'jour', label: 'Jour' },
          { value: 'semaine', label: 'Semaine' },
        ]}
      />

      {view === 'jour' && (
        <>
          <div className="no-scrollbar -mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-1">
            {week.map((d, i) => (
              <Chip key={d} selected={d === date} onClick={() => setDate(d)} className="shrink-0">
                {i === 0 ? 'Aujourd’hui' : i === 1 ? 'Demain' : formatDayShort(fromDayKey(d))}
                {menus.some((m) => m.date === d) && <span className="h-1.5 w-1.5 rounded-full bg-lavender" />}
              </Chip>
            ))}
          </div>
          {menu ? (
            <DayView menu={menu} profile={profile} training={!!trainingDays?.find((d) => d.date === date)?.training} onRecipe={setRecipe} onChange={(s) => changeMeal(menu, s)} onAte={(m) => ate(menu.date, m)} isEaten={(m) => isEaten(menu.date, m)} onRegenerate={() => genDay()} />
          ) : (
            <div className="mt-4">
              <EmptyState
                title="Pas encore de menu pour ce jour"
                text="Un menu équilibré, adapté à vos objectifs et à vos préférences, en un geste."
                action={
                  <Button icon={<Sparkles size={18} />} onClick={() => genDay()}>
                    Proposer un menu
                  </Button>
                }
              />
            </div>
          )}
        </>
      )}

      {view === 'semaine' && (
        <div className="mt-4 space-y-3">
          <div className="flex gap-2">
            <Button block icon={<Sparkles size={18} />} onClick={genWeek}>
              {menus.length ? 'Régénérer la semaine' : 'Générer la semaine'}
            </Button>
            <Button variant="secondary" icon={<ShoppingBasket size={18} />} onClick={() => nav('/courses')}>
              Courses
            </Button>
          </div>
          {week.map((d, i) => {
            const m = menus.find((x) => x.date === d)
            return (
              <Card key={d} as="button" className="p-4" onClick={() => (setDate(d), setView('jour'))}>
                <div className="flex items-baseline justify-between">
                  <p className="font-semibold">{i === 0 ? 'Aujourd’hui' : formatDayShort(fromDayKey(d))}</p>
                  {m && <span className="text-sm text-muted tabular-nums">{Math.round(menuTotals(m).kcal)} kcal</span>}
                </div>
                {m ? (
                  <ul className="mt-1.5 space-y-0.5 text-sm text-muted">
                    {m.meals.map((x) => (
                      <li key={x.slot} className="truncate">
                        {SLOT_EMOJI[x.slot]} {getRecipe(x.recipeId)?.name}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-sm text-muted">Aucun menu — touchez pour en créer un.</p>
                )}
              </Card>
            )
          })}
        </div>
      )}

      <RecipeSheet
        recipeId={recipe?.recipeId ?? null}
        scale={recipe?.scale ?? 1}
        onClose={() => setRecipe(null)}
        footer={
          recipe && (
            <Button block size="lg" icon={<Check size={18} />} onClick={async () => (await ate(date, recipe), setRecipe(null))}>
              J’ai mangé ça
            </Button>
          )
        }
      />
    </main>
  )
}

function DayView({ menu, profile, training, onRecipe, onChange, onAte, isEaten, onRegenerate }: { menu: DayMenu; profile: Profile; training: boolean; onRecipe: (m: MenuMeal) => void; onChange: (s: MenuMeal['slot']) => void; onAte: (m: MenuMeal) => void; isEaten: (m: MenuMeal) => boolean; onRegenerate: () => void }) {
  const tot = menuTotals(menu)
  const dairy = menuDairyCount(menu)
  const t = computeTargets(profile, training)
  return (
    <div className="mt-3 space-y-3">
      <Card className="bg-gradient-to-br from-sage-soft to-lavender-soft p-4">
        <p className="text-sm font-semibold">Total du menu</p>
        <p className="mt-1 text-[15px]">
          <NutrLine n={tot} />
        </p>
        <p className="mt-1 text-xs text-muted">
          Objectif ≈ {t.kcal} kcal · P {t.p} g · G {t.c} g · L {t.f} g
          {profile.dairyMode !== 'libre' && ` · ${dairy} produit${dairy > 1 ? 's' : ''} laitier${dairy > 1 ? 's' : ''}`}
        </p>
      </Card>
      {menu.meals.map((m) => {
        const r = getRecipe(m.recipeId)!
        const n = recipeNutr(r, m.scale)
        const done = isEaten(m)
        return (
          <Card key={m.slot} className="p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              {SLOT_EMOJI[m.slot]} {SLOT_LABEL[m.slot]}
            </p>
            <button type="button" className="mt-1 text-left font-display text-lg font-semibold leading-snug" onClick={() => onRecipe(m)}>
              {r.name}
            </button>
            <p className="mt-0.5 text-sm text-muted">
              <NutrLine n={n} /> · {r.prepMin} min
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {recipeIsDairy(r) && <Badge tone="lavender">laitier</Badge>}
              {r.tags?.slice(0, 3).map((x) => <Badge key={x} tone="neutral">{x}</Badge>)}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button size="sm" variant="secondary" icon={<BookOpen size={15} />} onClick={() => onRecipe(m)}>
                Recette
              </Button>
              <Button size="sm" variant="secondary" icon={<RefreshCw size={15} />} onClick={() => onChange(m.slot)} aria-label={`Changer le ${SLOT_LABEL[m.slot].toLowerCase()}`}>
                Changer
              </Button>
              <Button size="md" variant={done ? 'soft' : 'primary'} className={cx('col-span-2')} icon={<Check size={16} />} onClick={() => onAte(m)}>
                {done ? 'Noté dans mon journal ✓' : 'J’ai mangé ça'}
              </Button>
            </div>
          </Card>
        )
      })}
      <Button block variant="ghost" icon={<RefreshCw size={16} />} onClick={onRegenerate}>
        Proposer un autre menu complet
      </Button>
      <p className="text-center text-xs text-muted">Quantités ajustées à vos besoins. Viandes à acheter certifiées halal.</p>
    </div>
  )
}
