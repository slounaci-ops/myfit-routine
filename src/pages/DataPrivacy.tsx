import { Download, FileSpreadsheet, ShieldCheck, Trash2, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button, Card, PageHeader, SectionTitle, Segmented, Toggle, useUI } from '../components/ui'
import { db, requestPersistence } from '../db/db'
import { deleteAllData, exportAll, exportCsv, importAll, shareOrDownload } from '../db/actions'
import { useSessions } from '../hooks/data'
import { dayKey } from '../lib/dates'

export default function DataPrivacy() {
  const sessions = useSessions()
  const { toast, confirm } = useUI()
  const fileRef = useRef<HTMLInputElement>(null)
  const [persisted, setPersisted] = useState<boolean | null>(null)
  const [usage, setUsage] = useState<string>('')
  const [withPhotos, setWithPhotos] = useState(true)
  const [mode, setMode] = useState<'remplacer' | 'fusionner'>('remplacer')

  useEffect(() => {
    void (async () => {
      setPersisted((await navigator.storage?.persisted?.()) ?? null)
      const est = await navigator.storage?.estimate?.()
      if (est?.usage !== undefined) setUsage(`${(est.usage / 1024 / 1024).toFixed(1)} Mo utilisés`)
    })()
  }, [])

  const exportJson = async () => {
    const json = await exportAll(withPhotos)
    await shareOrDownload(`myfit-sauvegarde-${dayKey()}.json`, json, 'application/json')
    await db.kv.put({ key: 'lastBackup', value: new Date().toISOString() })
    toast('Sauvegarde exportée')
  }
  const csv = async () => {
    await shareOrDownload(`myfit-historique-${dayKey()}.csv`, await exportCsv(), 'text/csv;charset=utf-8')
    toast('Historique exporté en CSV')
  }
  const onImport = async (f: File) => {
    try {
      const text = await f.text()
      if (mode === 'remplacer' && !(await confirm({ title: 'Remplacer vos données ?', text: 'Les données actuelles seront remplacées par celles de la sauvegarde.', confirmLabel: 'Importer', danger: true }))) return
      const r = await importAll(text, mode)
      toast(`Import réussi : ${r.sessions} séance(s)`)
    } catch (e) {
      toast((e as Error).message || 'Fichier illisible')
    }
  }
  const wipe = async () => {
    if (!(await confirm({ title: 'Supprimer toutes mes données ?', text: 'Profil, séances, photos, planning… Tout sera effacé définitivement de cet appareil. Pensez à exporter une sauvegarde avant.', confirmLabel: 'Continuer', danger: true }))) return
    if (!(await confirm({ title: 'Dernière confirmation', text: 'Cette action est irréversible.', confirmLabel: 'Tout supprimer', danger: true }))) return
    await deleteAllData()
    window.location.hash = '#/'
    window.location.reload()
  }

  return (
    <main className="pb-nav px-5">
      <PageHeader title="Données & confidentialité" back />
      <Card className="flex gap-3 bg-sage-soft">
        <ShieldCheck className="mt-0.5 shrink-0 text-sage-strong" />
        <div className="space-y-1.5 text-[15px]">
          <p className="font-semibold">Vos données vous appartiennent.</p>
          <p>Elles sont enregistrées uniquement sur cet appareil (dans le navigateur). Aucun compte, aucune publicité, aucun suivi publicitaire, aucune transmission à un service externe.</p>
        </div>
      </Card>

      <SectionTitle>Stockage</SectionTitle>
      <Card className="space-y-2 text-[15px]">
        <p>
          {sessions?.length ?? 0} séance(s) enregistrée(s){usage ? ` · ${usage}` : ''}
        </p>
        <p className="text-sm text-muted">
          {persisted
            ? 'Stockage persistant accordé : le navigateur ne supprimera pas vos données automatiquement.'
            : 'Conseil : installez l’application sur l’écran d’accueil et exportez régulièrement une sauvegarde. Sur iPhone, Safari peut effacer les données d’un site non installé après plusieurs semaines sans visite.'}
        </p>
        {!persisted && (
          <Button size="sm" variant="soft" onClick={async () => setPersisted(await requestPersistence())}>
            Demander le stockage persistant
          </Button>
        )}
      </Card>

      <SectionTitle>Sauvegarder</SectionTitle>
      <Card className="space-y-3">
        <Toggle label="Inclure les photos" description="Fichier plus lourd, mais complet" checked={withPhotos} onChange={setWithPhotos} />
        <Button block size="lg" icon={<Download size={18} />} onClick={exportJson}>
          Exporter une sauvegarde (JSON)
        </Button>
        <Button block size="lg" variant="secondary" icon={<FileSpreadsheet size={18} />} onClick={csv}>
          Exporter l’historique (CSV / Excel)
        </Button>
        <p className="text-sm text-muted">Sur iPhone, choisissez « Enregistrer dans Fichiers » (iCloud Drive) pour conserver votre sauvegarde en sécurité.</p>
      </Card>

      <SectionTitle>Restaurer</SectionTitle>
      <Card className="space-y-3">
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { value: 'remplacer', label: 'Remplacer' },
            { value: 'fusionner', label: 'Fusionner' },
          ]}
        />
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void onImport(f)
            e.target.value = ''
          }}
        />
        <Button block size="lg" variant="secondary" icon={<Upload size={18} />} onClick={() => fileRef.current?.click()}>
          Importer une sauvegarde
        </Button>
      </Card>

      <SectionTitle>Supprimer</SectionTitle>
      <Card>
        <p className="mb-3 text-[15px] text-muted">Efface définitivement toutes vos données personnelles de cet appareil.</p>
        <Button block size="lg" variant="danger" icon={<Trash2 size={18} />} onClick={wipe}>
          Supprimer toutes mes données
        </Button>
      </Card>
    </main>
  )
}
