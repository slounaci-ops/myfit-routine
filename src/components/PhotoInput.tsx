import { Camera } from 'lucide-react'
import { useRef, type ReactNode } from 'react'
import { resizeImage } from '../lib/image'
import { Button } from './ui'

export function PhotoInput({ onPhoto, label = 'Ajouter une photo', variant = 'soft', icon }: { onPhoto: (b: Blob) => void; label?: string; variant?: 'soft' | 'secondary' | 'primary'; icon?: ReactNode }) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0]
          if (f) onPhoto(await resizeImage(f))
          e.target.value = ''
        }}
      />
      <Button variant={variant} size="sm" icon={icon ?? <Camera size={16} />} onClick={() => ref.current?.click()}>
        {label}
      </Button>
    </>
  )
}
