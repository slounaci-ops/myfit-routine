'use client'
import { useRef } from 'react'
import { ImagePlus, Trash2 } from 'lucide-react'
import { Button, useAction } from './ui'
import { api } from '@/lib/api'
export function ImageField({ label, value, onChange, disabled }: { label: string; value: string | null; onChange: (id: string) => void; disabled?: boolean }) {
  const ref = useRef<HTMLInputElement>(null), { busy, run } = useAction()
  return <div><div className="mb-1 text-[14px] font-semibold">{label}</div><div className="flex min-h-[74px] items-center gap-3">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {value ? <img src={`/api/files/${value}`} alt={label} className="h-[70px] max-w-[170px] rounded border border-filet bg-white object-contain p-1" /> : <div className="grid h-[70px] w-[110px] place-items-center rounded border border-dashed border-filet-fort text-[13px] text-doux">Aucune image</div>}
    <input ref={ref} hidden type="file" accept="image/png,image/jpeg" aria-label={label} onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; const d = new FormData(); d.set('file', f); const r = await run('up', () => api<{ id: string }>('/api/files', 'POST', d)); if (r) onChange(r.id) }} />
    {!disabled && <><Button small busy={busy === 'up'} icon={<ImagePlus size={16} />} onClick={() => ref.current?.click()}>{value ? 'Remplacer' : 'Importer'}</Button>{value && <Button small kind="nu" aria-label={`Retirer : ${label}`} icon={<Trash2 size={16} />} onClick={() => onChange('')} />}</>}</div></div>
}
