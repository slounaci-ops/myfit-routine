import { ChevronRight, Heart } from 'lucide-react'
import type { ReactNode } from 'react'
import { EQUIPMENT } from '../data/equipment'
import type { Exercise } from '../data/types'
import { MUSCLES } from '../data/muscles'
import { MachineVisual } from './EquipmentArt'
import { cx } from './ui'

export function ExerciseRow({ ex, onClick, right, favorite, subtitle, selected }: { ex: Exercise; onClick?: () => void; right?: ReactNode; favorite?: boolean; subtitle?: ReactNode; selected?: boolean }) {
  return (
    <div
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={(e) => onClick && e.key === 'Enter' && onClick()}
      className={cx(
        'flex w-full items-center gap-3 rounded-3xl border bg-surface p-2.5 pr-3 text-left shadow-soft transition',
        onClick && 'cursor-pointer active:scale-[0.99]',
        selected ? 'border-sage-strong ring-2 ring-sage/30' : 'border-line/60',
      )}
    >
      <MachineVisual id={ex.equipment} className="h-16 w-16 shrink-0" rounded="rounded-2xl" />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 font-semibold leading-snug">
          <span className="line-clamp-2">{ex.nameFr}</span>
          {favorite && <Heart size={14} className="shrink-0 fill-rose text-rose" />}
        </p>
        <p className="truncate text-sm text-muted">{subtitle ?? `${EQUIPMENT[ex.equipment].label} · ${ex.primary.map((m) => MUSCLES[m].short).join(', ')}`}</p>
      </div>
      {right ?? (onClick && <ChevronRight size={18} className="shrink-0 text-muted" />)}
    </div>
  )
}
