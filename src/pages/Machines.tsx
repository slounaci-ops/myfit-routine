import { Trash2 } from 'lucide-react'
import { EquipmentIllustration } from '../components/EquipmentArt'
import { PhotoInput } from '../components/PhotoInput'
import { EquipmentSection } from '../components/ProfileSections'
import { Button, Card, PageHeader, SectionTitle, useUI } from '../components/ui'
import { EQUIPMENT, EQUIPMENT_IDS } from '../data/equipment'
import type { EquipmentId } from '../data/types'
import { db, uid } from '../db/db'
import { saveProfile } from '../db/profile'
import { useBlobUrl, useMachinePhotos, useProfile } from '../hooks/data'
import type { Photo } from '../db/models'

export default function Machines() {
  const p = useProfile()
  const photos = useMachinePhotos()
  const { toast } = useUI()
  if (!p) return null
  const machines = EQUIPMENT_IDS.filter((e) => e !== 'poids_corps' && e !== 'tapis_sol')
  return (
    <main className="pb-nav px-5">
      <PageHeader title="Mes machines" subtitle="Disponibilité et photos de ma salle" back />
      <p className="text-[15px] text-muted">Les séances ne proposeront que les équipements sélectionnés. Tout est enregistré automatiquement.</p>
      <SectionTitle>Disponibles dans ma salle</SectionTitle>
      <EquipmentSection value={p} onChange={saveProfile} compact />

      <SectionTitle>Photos de mes machines</SectionTitle>
      <p className="mb-3 text-sm text-muted">Photographiez les machines de votre salle pour les reconnaître plus facilement pendant vos séances. Les photos restent sur votre appareil.</p>
      <div className="space-y-2.5">
        {machines.map((id) => (
          <MachinePhotoRow
            key={id}
            id={id}
            photo={photos?.find((ph) => ph.equipmentId === id)}
            onPhoto={async (blob) => {
              const old = photos?.find((ph) => ph.equipmentId === id)
              if (old) await db.photos.delete(old.id)
              await db.photos.put({ id: uid('ph_'), kind: 'machine', equipmentId: id, date: new Date().toISOString(), blob })
              toast('Photo enregistrée')
            }}
          />
        ))}
      </div>
    </main>
  )
}

function MachinePhotoRow({ id, photo, onPhoto }: { id: EquipmentId; photo?: Photo; onPhoto: (b: Blob) => void }) {
  const url = useBlobUrl(photo?.blob)
  return (
    <Card className="flex items-center gap-3 p-2.5">
      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-sand-soft">
        {url ? <img src={url} alt="" className="h-full w-full object-cover" /> : <div className="p-1.5"><EquipmentIllustration id={id} /></div>}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{EQUIPMENT[id].label}</p>
        <p className="text-xs text-muted">{url ? 'Votre photo' : 'Illustration'}</p>
      </div>
      <PhotoInput label={url ? 'Changer' : 'Photo'} onPhoto={onPhoto} />
      {photo && (
        <Button size="sm" variant="ghost" aria-label="Supprimer la photo" onClick={() => db.photos.delete(photo.id)}>
          <Trash2 size={16} />
        </Button>
      )}
    </Card>
  )
}
