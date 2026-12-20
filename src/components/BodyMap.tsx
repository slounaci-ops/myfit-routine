import { useState } from 'react'
import { MUSCLES } from '../data/muscles'
import type { MuscleId } from '../data/types'
import { cx, Segmented } from './ui'

type Side = 'face' | 'dos'

interface Zone {
  id: MuscleId
  d: string
  /** Dessiné une seule fois (centré) au lieu d'être symétrisé */
  center?: boolean
}

// Silhouette (moitié gauche, symétrisée)
const HEAD = 'M100 10 C110 10 117 18 117 30 C117 42 110 50 100 50 C90 50 83 42 83 30 C83 18 90 10 100 10 Z'
const NECK = 'M91 46 Q100 52 109 46 L111 63 L89 63 Z'
const TORSO_L = 'M100 60 L100 192 L62 192 Q66 176 68 160 Q66 140 58 118 L54 86 Q57 70 74 65 Q88 61 100 60 Z'
const ARM_L = 'M55 82 Q44 86 42 104 L38 150 Q34 176 31 202 Q29 214 36 217 Q43 215 45 204 L52 160 L58 120 Z'
const LEG_L = 'M62 186 Q57 222 63 262 Q66 280 67 296 Q63 330 69 366 L71 380 Q78 388 89 382 L89 368 Q93 330 92 298 Q94 280 96 262 Q100 226 100 196 L100 186 Z'

const FRONT: Zone[] = [
  { id: 'epaules', d: 'M74 67 C62 68 54 78 53 92 C53 98 54 103 56 107 C60 96 66 86 79 80 C80 75 78 70 74 67 Z' },
  { id: 'pectoraux', d: 'M81 80 C88 76 96 76 99 79 L99 106 C92 112 80 112 72 106 C68 100 70 88 81 80 Z' },
  { id: 'biceps', d: 'M51 109 C46 119 44 132 44 146 C48 150 52 150 54 146 C56 134 57 121 57 111 Z' },
  { id: 'abdominaux', center: true, d: 'M87 115 Q100 112 113 115 L112 176 C106 183 94 183 88 176 Z' },
  { id: 'obliques', d: 'M73 113 C78 116 82 117 85 117 L86 176 C80 172 74 164 72 154 C70 140 70 126 73 113 Z' },
  { id: 'abducteurs', d: 'M64 186 C60 200 60 214 62 228 L68 223 C68 209 69 197 72 189 Z' },
  { id: 'quadriceps', d: 'M72 190 C67 210 66 236 70 262 C76 270 86 270 91 262 C90 240 91 216 95 197 C88 190 80 188 72 190 Z' },
  { id: 'adducteurs', d: 'M97 197 C93 212 92 232 93 252 L97 254 C99 234 100 214 100 199 Z' },
  { id: 'mollets', d: 'M70 296 C66 312 68 334 74 350 L86 350 C91 334 92 312 88 296 C82 291 76 291 70 296 Z' },
]

const BACK: Zone[] = [
  { id: 'epaules', d: 'M74 67 C62 68 54 78 53 92 C53 98 54 103 56 107 C60 96 66 86 79 80 C80 75 78 70 74 67 Z' },
  { id: 'dos', center: true, d: 'M84 63 Q100 59 116 63 L128 76 C134 92 132 112 124 130 C118 140 110 146 100 148 C90 146 82 140 76 130 C68 112 66 92 72 76 Z' },
  { id: 'triceps', d: 'M51 109 C46 119 44 132 44 146 C48 150 52 150 54 146 C56 134 57 121 57 111 Z' },
  { id: 'lombaires', center: true, d: 'M87 150 Q100 154 113 150 L114 179 Q100 183 86 179 Z' },
  { id: 'abducteurs', d: 'M66 171 C64 179 64 186 66 192 C72 187 78 183 84 181 C82 175 76 169 66 171 Z' },
  { id: 'fessiers', d: 'M68 194 C68 207 76 219 92 219 C98 217 100 209 99 187 C90 181 78 182 68 194 Z' },
  { id: 'ischios', d: 'M70 224 C68 242 70 258 74 272 L92 272 C94 256 96 240 96 224 C88 220 78 220 70 224 Z' },
  { id: 'mollets', d: 'M70 294 C64 310 66 330 74 346 L86 346 C92 330 92 310 88 294 C82 288 76 288 70 294 Z' },
]

const MIRROR = 'matrix(-1 0 0 1 200 0)'

export interface BodyMapProps {
  selected?: MuscleId[]
  onToggle?: (m: MuscleId) => void
  /** Mode « carte de chaleur » : intensité 0..1 par muscle */
  heat?: Partial<Record<MuscleId, number>>
  side?: Side
  showToggle?: boolean
  className?: string
  compact?: boolean
}

export function BodyMap({ selected = [], onToggle, heat, side: sideProp, showToggle = true, className, compact }: BodyMapProps) {
  const [sideState, setSide] = useState<Side>('face')
  const side = sideProp ?? sideState
  const interactive = !!onToggle

  return (
    <div className={cx('flex flex-col items-center', className)}>
      {showToggle && !sideProp && (
        <Segmented
          className="mb-3 w-full max-w-60"
          value={side}
          onChange={setSide}
          options={[
            { value: 'face', label: 'Face' },
            { value: 'dos', label: 'Dos' },
          ]}
        />
      )}
      <BodySvg side={side} selected={selected} onToggle={onToggle} heat={heat} interactive={interactive} compact={compact} />
    </div>
  )
}

export function BodySvg({
  side,
  selected = [],
  onToggle,
  heat,
  interactive,
  compact,
}: {
  side: Side
  selected?: MuscleId[]
  onToggle?: (m: MuscleId) => void
  heat?: Partial<Record<MuscleId, number>>
  interactive?: boolean
  compact?: boolean
}) {
  const zones = side === 'face' ? FRONT : BACK
  const fillFor = (id: MuscleId) => {
    if (heat) {
      const v = heat[id] ?? 0
      return v > 0 ? `color-mix(in srgb, var(--sage-strong) ${Math.round(25 + v * 75)}%, var(--sand-soft))` : 'var(--sand-soft)'
    }
    return selected.includes(id) ? 'var(--sage-strong)' : 'var(--sand-soft)'
  }
  const renderZone = (z: Zone, mirrored: boolean) => {
    const isSel = selected.includes(z.id)
    return (
      <path
        key={z.id + (mirrored ? '-r' : '-l')}
        d={z.d}
        transform={mirrored ? MIRROR : undefined}
        fill={fillFor(z.id)}
        stroke={isSel ? 'var(--sage-strong)' : 'var(--line)'}
        strokeWidth={1}
        className={cx('transition-[fill] duration-300', interactive && 'cursor-pointer hover:brightness-95 focus:outline-none')}
        role={interactive ? 'button' : undefined}
        aria-label={interactive ? `${MUSCLES[z.id].label}${isSel ? ' (sélectionné)' : ''}` : undefined}
        aria-pressed={interactive ? isSel : undefined}
        tabIndex={interactive && !mirrored ? 0 : undefined}
        data-zone={z.id}
        onClick={interactive ? () => onToggle?.(z.id) : undefined}
        onKeyDown={interactive ? (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onToggle?.(z.id)) : undefined}
      >
        <title>{MUSCLES[z.id].label}</title>
      </path>
    )
  }
  return (
    <svg
      viewBox="0 0 200 392"
      className={cx('h-auto w-full', compact ? 'max-w-28' : 'max-w-56')}
      aria-label={`Silhouette vue de ${side === 'face' ? 'face' : 'dos'}`}
    >
      <g fill="var(--surface-2)" stroke="var(--line)" strokeWidth={1.2}>
        <path d={HEAD} />
        <path d={NECK} />
        {[false, true].map((m) => (
          <g key={String(m)} transform={m ? MIRROR : undefined}>
            <path d={ARM_L} />
            <path d={LEG_L} />
            <path d={TORSO_L} />
          </g>
        ))}
      </g>
      {side === 'dos' && <path d="M100 64 L100 186" stroke="var(--line)" strokeWidth={1} />}
      {zones.map((z) => (z.center ? renderZone(z, false) : [renderZone(z, false), renderZone(z, true)]))}
      {side === 'face' && (
        <g stroke="var(--surface)" strokeOpacity={0.6} strokeWidth={1} fill="none" pointerEvents="none">
          <path d="M100 118 L100 176" />
          <path d="M89 133 Q100 135 111 133 M89 150 Q100 152 111 150" />
        </g>
      )}
    </svg>
  )
}
