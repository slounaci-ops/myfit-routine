import { Plus, ScanBarcode, Search, ThumbsDown, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnalysisCard, FoodIcon, NutrLine } from '../components/food'
import { Badge, Button, Chip, inputClass, PageHeader, Segmented, Sheet, useUI } from '../components/ui'
import { CATEGORY_LABEL, FOODS } from '../data/foods'
import type { Food, FoodCategory } from '../data/types'
import { db } from '../db/db'
import type { CustomFood } from '../db/models'
import { saveProfile } from '../db/profile'
import { foodBlockReasons, normalize } from '../engine/restrictions'
import { useCustomFoods, useProfile } from '../hooks/data'

export default function Foods() {
  const profile = useProfile()
  const custom = useCustomFoods()
  const nav = useNavigate()
  const { confirm } = useUI()
  const [tab, setTab] = useState<'base' | 'mes'>('base')
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<FoodCategory | null>(null)
  const [detail, setDetail] = useState<Food | null>(null)
  const [mine, setMine] = useState<CustomFood | null>(null)

  const list = useMemo(() => {
    const n = normalize(q)
    return FOODS.filter((f) => (!cat || f.category === cat) && (!n || normalize(f.name).includes(n)))
  }, [q, cat])
  if (!profile || !custom) return null
  const cats = Object.keys(CATEGORY_LABEL) as FoodCategory[]

  return (
    <main className="pb-nav px-5">
      <PageHeader
        title="Aliments"
        subtitle={`${FOODS.length} aliments courants · ${custom.length} à vous`}
        right={
          <Button size="sm" variant="soft" icon={<ScanBarcode size={16} />} onClick={() => nav('/ajouter?onglet=scanner')}>
            Scanner
          </Button>
        }
      />
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'base', label: 'Base d’aliments' },
          { value: 'mes', label: `Mes aliments (${custom.length})` },
        ]}
      />
      {tab === 'base' && (
        <>
          <div className="relative mt-3">
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
            <input className={inputClass + ' pl-11'} type="search" placeholder="Rechercher" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher un aliment" />
          </div>
          <div className="no-scrollbar -mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-1">
            <Chip selected={!cat} onClick={() => setCat(null)} className="shrink-0">
              Tout
            </Chip>
            {cats.map((c) => (
              <Chip key={c} selected={cat === c} onClick={() => setCat(cat === c ? null : c)} className="shrink-0">
                {CATEGORY_LABEL[c]}
              </Chip>
            ))}
          </div>
          <div className="mt-3 space-y-2">
            {list.map((f) => {
              const blocked = foodBlockReasons(f, profile.banned)
              const disliked = profile.dislikedFoods.includes(f.id)
              return (
                <button key={f.id} type="button" onClick={() => setDetail(f)} className="flex w-full items-center gap-3 rounded-3xl border border-line/60 bg-surface p-2.5 pr-3.5 text-left shadow-soft">
                  <FoodIcon food={f} />
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate font-semibold ${blocked.length ? 'text-muted line-through' : ''}`}>{f.name}</span>
                    <span className="block truncate text-xs text-muted">
                      {blocked.length ? `🚫 ${blocked.join(', ')}` : `${f.per100.kcal} kcal · P ${f.per100.p} · G ${f.per100.c} · L ${f.per100.f} / 100 ${f.liquid ? 'ml' : 'g'}`}
                    </span>
                  </span>
                  {f.dairy && <Badge tone="lavender">laitier</Badge>}
                  {disliked && <ThumbsDown size={16} className="text-muted" />}
                </button>
              )
            })}
          </div>
        </>
      )}
      {tab === 'mes' && (
        <div className="mt-3 space-y-2">
          <Button block variant="secondary" icon={<Plus size={18} />} onClick={() => nav('/ajouter?onglet=creer')}>
            Créer un aliment
          </Button>
          {custom.map((f) => (
            <button key={f.id} type="button" onClick={() => setMine(f)} className="flex w-full items-center gap-3 rounded-3xl border border-line/60 bg-surface p-2.5 pr-3.5 text-left shadow-soft">
              <FoodIcon />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{f.name}</span>
                <span className="block truncate text-xs text-muted">
                  {f.brand ? `${f.brand} · ` : ''}
                  {f.per100.kcal} kcal / 100 g {f.source === 'scan' ? '· scanné' : ''}
                </span>
              </span>
              {f.analysis?.halal === 'haram' && <Badge tone="rose">non halal</Badge>}
              {f.analysis && f.analysis.bannedHits.length > 0 && <Badge tone="rose">banni</Badge>}
            </button>
          ))}
          {!custom.length && <p className="py-8 text-center text-muted">Les produits que vous scannez ou créez apparaîtront ici.</p>}
        </div>
      )}

      <Sheet open={!!detail} onClose={() => setDetail(null)} title={detail?.name}>
        {detail && (
          <div className="space-y-3 pb-2">
            <p className="text-sm">
              Pour 100 {detail.liquid ? 'ml' : 'g'} : <NutrLine n={detail.per100} /> · fibres {detail.per100.fiber} g
            </p>
            {detail.portions && <p className="text-sm text-muted">Portions : {detail.portions.map((p) => `${p.label} (${p.g} ${detail.liquid ? 'ml' : 'g'})`).join(' · ')}</p>}
            <div className="flex flex-wrap gap-1.5">
              <Badge tone="neutral">{CATEGORY_LABEL[detail.category]}</Badge>
              {detail.dairy && <Badge tone="lavender">Produit laitier</Badge>}
              {detail.meat && <Badge tone="sage">À acheter certifié halal</Badge>}
            </div>
            {detail.check && <p className="rounded-2xl bg-sand-soft p-3 text-sm">⚠️ {detail.check}</p>}
            {foodBlockReasons(detail, profile.banned).length > 0 && <p className="rounded-2xl bg-rose-soft p-3 text-sm">🚫 Masqué dans les recherches et les menus : {foodBlockReasons(detail, profile.banned).join(', ')}.</p>}
            <Button
              block
              variant={profile.dislikedFoods.includes(detail.id) ? 'soft' : 'secondary'}
              icon={<ThumbsDown size={16} />}
              onClick={() => saveProfile({ dislikedFoods: profile.dislikedFoods.includes(detail.id) ? profile.dislikedFoods.filter((x) => x !== detail.id) : [...profile.dislikedFoods, detail.id] })}
            >
              {profile.dislikedFoods.includes(detail.id) ? 'Je n’aime pas (ne plus proposer) ✓' : 'Je n’aime pas : ne pas le proposer dans les menus'}
            </Button>
            <p className="text-xs text-muted">Valeurs moyennes indicatives. Pour un produit précis, scannez son code-barres.</p>
          </div>
        )}
      </Sheet>

      <Sheet open={!!mine} onClose={() => setMine(null)} title={mine?.name}>
        {mine && (
          <div className="space-y-3 pb-2">
            {mine.brand && <p className="-mt-2 text-sm text-muted">{mine.brand}</p>}
            <p className="text-sm">
              Pour 100 g : <NutrLine n={mine.per100} />
            </p>
            {mine.barcode && <p className="text-xs text-muted">Code-barres : {mine.barcode}</p>}
            {mine.analysis && <AnalysisCard a={mine.analysis} />}
            <Button
              block
              variant="danger"
              icon={<Trash2 size={16} />}
              onClick={async () => {
                if (await confirm({ title: 'Supprimer cet aliment ?', text: 'Les entrées déjà notées dans votre journal sont conservées.', confirmLabel: 'Supprimer', danger: true })) {
                  await db.foods.delete(mine.id)
                  setMine(null)
                }
              }}
            >
              Supprimer de mes aliments
            </Button>
          </div>
        )}
      </Sheet>
    </main>
  )
}
