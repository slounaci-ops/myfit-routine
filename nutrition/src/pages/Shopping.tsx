import { useLiveQuery } from 'dexie-react-hooks'
import { Check, Copy } from 'lucide-react'
import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Card, cx, EmptyState, PageHeader, useUI } from '../components/ui'
import { CATEGORY_EMOJI, CATEGORY_LABEL, getFood } from '../data/foods'
import type { FoodCategory } from '../data/types'
import { db } from '../db/db'
import { shoppingList } from '../engine/menu'
import { addDays, dayKey } from '../lib/dates'

function qty(g: number, liquid?: boolean) {
  if (g >= 1000) return `${(g / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} ${liquid ? 'L' : 'kg'}`
  return `${g} ${liquid ? 'ml' : 'g'}`
}

export default function Shopping() {
  const nav = useNavigate()
  const { toast } = useUI()
  const week = Array.from({ length: 7 }, (_, i) => dayKey(addDays(new Date(), i)))
  const menus = useLiveQuery(() => db.menus.where('date').anyOf(week).toArray(), [week.join()])
  const checked = useLiveQuery(async () => ((await db.kv.get('courses'))?.value as string[]) ?? [], [])
  const list = useMemo(() => (menus ? shoppingList(menus).filter((x) => x.category !== 'epices' || x.grams >= 15) : []), [menus])
  if (!menus || !checked) return null
  const groups = [...new Set(list.map((x) => x.category))] as FoodCategory[]
  const toggle = (id: string) => db.kv.put({ key: 'courses', value: checked.includes(id) ? checked.filter((x) => x !== id) : [...checked, id] })
  const text = groups.map((g) => `${CATEGORY_LABEL[g]}\n` + list.filter((x) => x.category === g).map((x) => `- ${x.name} : ${qty(x.grams, getFood(x.foodId)?.liquid)}`).join('\n')).join('\n\n')

  return (
    <main className="pb-nav px-5">
      <PageHeader title="Liste de courses" subtitle={`Pour ${menus.length} jour${menus.length > 1 ? 's' : ''} de menus`} back />
      {!list.length ? (
        <EmptyState title="Aucun menu planifié" text="Générez des menus pour obtenir automatiquement votre liste de courses." action={<Button onClick={() => nav('/menus')}>Voir les menus</Button>} />
      ) : (
        <>
          <div className="mb-3 flex gap-2">
            <Button
              size="sm"
              variant="secondary"
              icon={<Copy size={15} />}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(text)
                  toast('Liste copiée : collez-la dans vos Notes')
                } catch {
                  toast('Copie impossible sur cet appareil')
                }
              }}
            >
              Copier la liste
            </Button>
            {checked.length > 0 && (
              <Button size="sm" variant="ghost" onClick={() => db.kv.put({ key: 'courses', value: [] })}>
                Tout décocher
              </Button>
            )}
          </div>
          <p className="mb-3 text-sm text-muted">🕌 Viandes : pensez à la certification halal. Les quantités sont des quantités crues ou telles qu’indiquées.</p>
          {groups.map((g) => (
            <section key={g} className="mb-4">
              <h2 className="mb-2 font-display text-lg font-semibold">
                {CATEGORY_EMOJI[g]} {CATEGORY_LABEL[g]}
              </h2>
              <Card className="divide-y divide-line/60 p-0">
                {list
                  .filter((x) => x.category === g)
                  .map((x) => {
                    const on = checked.includes(x.foodId)
                    return (
                      <button key={x.foodId} type="button" onClick={() => toggle(x.foodId)} className="flex w-full items-center gap-3 px-4 py-3 text-left" aria-pressed={on}>
                        <span className={cx('flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2', on ? 'border-sage-strong bg-sage-strong text-on-accent' : 'border-line')}>{on && <Check size={14} />}</span>
                        <span className={cx('flex-1', on && 'text-muted line-through')}>{x.name}</span>
                        <span className="text-sm text-muted tabular-nums">{qty(x.grams, getFood(x.foodId)?.liquid)}</span>
                      </button>
                    )
                  })}
              </Card>
            </section>
          ))}
        </>
      )}
    </main>
  )
}
