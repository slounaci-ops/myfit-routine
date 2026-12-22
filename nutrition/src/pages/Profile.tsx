import { Download, Dumbbell, FileSpreadsheet, Info, ShieldCheck, Trash2, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { AboutSection, DietSection, GoalSection } from '../components/ProfileForm'
import { Button, Card, Field, inputClass, PageHeader, SectionTitle, Segmented, Stepper, Toggle, useUI } from '../components/ui'
import { APP_NAME, APP_VERSION, COMPANION_URL } from '../config/app'
import { db } from '../db/db'
import type { Profile as P } from '../db/models'
import { saveProfile } from '../db/profile'
import { computeTargets } from '../engine/targets'
import { useProfile } from '../hooks/data'
import { exportAll, exportCsv, importAll, shareOrDownload } from '../lib/actions'
import { dayKey } from '../lib/dates'
import { parseDecimal } from '../lib/format'

export default function Profile() {
  const stored = useProfile()
  const [p, setP] = useState<P | null>(null)
  const { toast, confirm } = useUI()
  const file = useRef<HTMLInputElement>(null)
  const [mode, setMode] = useState<'remplacer' | 'fusionner'>('remplacer')
  useEffect(() => {
    if (stored && !p) setP(stored)
  }, [stored, p])
  if (!p) return null
  // enregistrement automatique à chaque modification
  const patch = (x: Partial<P>) => {
    setP({ ...p, ...x })
    void saveProfile(x)
  }
  const t = computeTargets(p)
  const manual = !!p.manual

  return (
    <main className="pb-nav px-5">
      <PageHeader title="Profil" subtitle="Enregistré automatiquement" />

      <SectionTitle>Mes repères</SectionTitle>
      <Card className="p-4">
        <div className="grid grid-cols-4 gap-2 text-center">
          {[
            ['kcal', t.kcal],
            ['Prot.', `${t.p} g`],
            ['Gluc.', `${t.c} g`],
            ['Lip.', `${t.f} g`],
          ].map(([l, v]) => (
            <div key={l}>
              <p className="font-display text-lg font-semibold">{v}</p>
              <p className="text-[11px] text-muted">{l}</p>
            </div>
          ))}
        </div>
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer font-semibold text-sage-strong">Comment c’est calculé ?</summary>
          <ul className="mt-2 space-y-1 text-muted">
            {t.explanation.map((e) => (
              <li key={e}>• {e}</li>
            ))}
          </ul>
        </details>
        <Toggle
          label="Saisir mes objectifs moi-même"
          description="Par exemple ceux donnés par un·e diététicien·ne"
          checked={manual}
          onChange={(v) => patch({ manual: v ? { kcal: t.kcal, p: t.p, c: t.c, f: t.f } : undefined })}
        />
        {manual && p.manual && (
          <div className="grid grid-cols-4 gap-2">
            {(['kcal', 'p', 'c', 'f'] as const).map((k) => (
              <Field key={k} label={{ kcal: 'kcal', p: 'Prot. (g)', c: 'Gluc. (g)', f: 'Lip. (g)' }[k]}>
                <input className={inputClass + ' px-2'} inputMode="numeric" defaultValue={p.manual![k]} onBlur={(e) => patch({ manual: { ...p.manual!, [k]: parseDecimal(e.target.value) ?? p.manual![k] } })} />
              </Field>
            ))}
          </div>
        )}
        <Toggle label="Bonus les jours de sport" description="+150 kcal quand vous cochez « Jour de sport »" checked={p.trainingBoost} onChange={(v) => patch({ trainingBoost: v })} />
      </Card>

      <SectionTitle>À propos de moi</SectionTitle>
      <Card className="p-4">
        <AboutSection value={p} onChange={patch} />
      </Card>
      <SectionTitle>Activité & objectif</SectionTitle>
      <Card className="p-4">
        <GoalSection value={p} onChange={patch} />
      </Card>
      <SectionTitle>Mon alimentation</SectionTitle>
      <Card className="p-4">
        <DietSection value={p} onChange={patch} />
      </Card>

      <SectionTitle>Affichage</SectionTitle>
      <Card className="divide-y divide-line/60 py-1">
        <div className="py-3">
          <p className="mb-2 font-medium">Apparence</p>
          <Segmented
            value={p.theme}
            onChange={(theme) => patch({ theme })}
            options={[
              { value: 'clair', label: 'Clair' },
              { value: 'sombre', label: 'Sombre' },
              { value: 'systeme', label: 'Auto' },
            ]}
          />
        </div>
        <Toggle label="Afficher les calories" description="Désactivé : seulement des pourcentages et les macros" checked={p.showKcal} onChange={(v) => patch({ showKcal: v })} />
        <div className="py-3">
          <Stepper label="Objectif d’eau (ml)" value={p.waterGoalMl} min={500} max={4000} step={250} onChange={(v) => patch({ waterGoalMl: v })} />
        </div>
      </Card>

      <SectionTitle>Mes données</SectionTitle>
      <Card className="space-y-3">
        <p className="flex gap-2 text-sm">
          <ShieldCheck size={18} className="shrink-0 text-sage-strong" />
          Tout reste sur ce téléphone. Seul le code-barres d’un produit scanné est envoyé à Open Food Facts pour en obtenir la fiche.
        </p>
        <Button
          block
          icon={<Download size={18} />}
          onClick={async () => {
            await shareOrDownload(`myfit-nutrition-${dayKey()}.json`, await exportAll(), 'application/json')
            toast('Sauvegarde exportée')
          }}
        >
          Exporter une sauvegarde (JSON)
        </Button>
        <Button block variant="secondary" icon={<FileSpreadsheet size={18} />} onClick={async () => shareOrDownload(`myfit-nutrition-journal-${dayKey()}.csv`, await exportCsv(), 'text/csv;charset=utf-8')}>
          Exporter mon journal (CSV / Excel)
        </Button>
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { value: 'remplacer', label: 'Remplacer' },
            { value: 'fusionner', label: 'Fusionner' },
          ]}
        />
        <input
          ref={file}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (!f) return
            try {
              if (mode === 'remplacer' && !(await confirm({ title: 'Remplacer vos données ?', text: 'Vos données actuelles seront remplacées par la sauvegarde.', confirmLabel: 'Importer', danger: true }))) return
              const r = await importAll(await f.text(), mode)
              toast(`Import réussi : ${r.entries} aliment(s) notés`)
            } catch (err) {
              toast((err as Error).message || 'Fichier illisible')
            }
          }}
        />
        <Button block variant="secondary" icon={<Upload size={18} />} onClick={() => file.current?.click()}>
          Importer une sauvegarde
        </Button>
        <Button
          block
          variant="danger"
          icon={<Trash2 size={18} />}
          onClick={async () => {
            if (!(await confirm({ title: 'Supprimer toutes mes données ?', text: 'Journal, aliments, menus, profil : tout sera effacé de cet appareil. Pensez à exporter une sauvegarde avant.', confirmLabel: 'Continuer', danger: true }))) return
            if (!(await confirm({ title: 'Dernière confirmation', text: 'Cette action est irréversible.', confirmLabel: 'Tout supprimer', danger: true }))) return
            await db.delete()
            window.location.hash = '#/'
            window.location.reload()
          }}
        >
          Supprimer toutes mes données
        </Button>
      </Card>

      <a href={COMPANION_URL} className="mt-6 flex items-center gap-3 rounded-3xl bg-gradient-to-br from-sage-soft to-lavender-soft p-4">
        <Dumbbell className="text-sage-strong" />
        <span className="flex-1">
          <span className="block font-semibold">Ouvrir MyFit Routine</span>
          <span className="block text-sm text-muted">Votre application de séances de sport</span>
        </span>
      </a>

      <p className="mt-6 flex gap-2 text-sm text-muted">
        <Info size={16} className="mt-0.5 shrink-0" />
        {APP_NAME} · version {APP_VERSION}. Valeurs nutritionnelles indicatives. Cette application ne remplace pas l’avis d’un médecin ou d’un·e diététicien·ne, notamment en cas de grossesse, de pathologie ou de troubles du comportement alimentaire.
      </p>
    </main>
  )
}
