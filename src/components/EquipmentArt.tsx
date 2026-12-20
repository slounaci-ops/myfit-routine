import type { ReactNode } from 'react'
import type { EquipmentId } from '../data/types'
import { useBlobUrl, useMachinePhotos } from '../hooks/data'
import { cx } from './ui'

/**
 * Illustrations schématiques des équipements, dessinées pour l'application
 * (aucune photographie externe). L'utilisatrice peut les remplacer par ses
 * propres photos depuis la fiche d'un exercice ou la gestion des machines.
 */

const S = { stroke: 'var(--ink)', strokeOpacity: 0.72, strokeWidth: 3, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' }
const PAD = { fill: 'var(--sage)', stroke: 'var(--sage-strong)', strokeWidth: 1.5 }
const PAD2 = { fill: 'var(--lavender)', stroke: 'var(--lavender)', strokeWidth: 1 }
const METAL = { fill: 'var(--sand)', stroke: 'var(--ink)', strokeOpacity: 0.5, strokeWidth: 1.2 }
const CABLE = { stroke: 'var(--lavender)', strokeWidth: 2, fill: 'none' }

function Floor() {
  return <line x1={8} y1={110} x2={152} y2={110} stroke="var(--line)" strokeWidth={3} strokeLinecap="round" />
}

function Stack({ x = 128, top = 26 }: { x?: number; top?: number }) {
  const plates = []
  for (let y = top + 36; y < 102; y += 7) plates.push(<rect key={y} x={x} y={y} width={18} height={5.5} rx={1.5} {...METAL} />)
  return (
    <g>
      <line x1={x - 3} y1={top} x2={x - 3} y2={110} {...S} />
      <line x1={x + 21} y1={top} x2={x + 21} y2={110} {...S} />
      <line x1={x - 5} y1={top} x2={x + 23} y2={top} {...S} />
      <line x1={x + 9} y1={top} x2={x + 9} y2={top + 36} {...CABLE} />
      {plates}
    </g>
  )
}

function Seat({ x, y, w = 34, back = true, backH = 38, recline = 0 }: { x: number; y: number; w?: number; back?: boolean; backH?: number; recline?: number }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={8} rx={4} {...PAD} />
      {back && <rect x={x - 2 - recline} y={y - backH} width={9} height={backH + 4} rx={4.5} {...PAD} transform={recline ? `rotate(${-recline} ${x + 2} ${y})` : undefined} />}
      <line x1={x + w / 2} y1={y + 8} x2={x + w / 2} y2={110} {...S} />
      <line x1={x + 4} y1={110} x2={x + w - 4} y2={110} {...S} />
    </g>
  )
}

function Dumbbell({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x={-4} y={-3} width={36} height={6} rx={3} fill="var(--ink)" fillOpacity={0.6} />
      <rect x={-12} y={-12} width={10} height={24} rx={3} {...PAD} />
      <rect x={30} y={-12} width={10} height={24} rx={3} {...PAD} />
      <rect x={-17} y={-8} width={6} height={16} rx={2} {...PAD2} />
      <rect x={39} y={-8} width={6} height={16} rx={2} {...PAD2} />
    </g>
  )
}

const ART: Record<EquipmentId, ReactNode> = {
  presse_cuisses: (
    <g>
      <line x1={22} y1={104} x2={118} y2={28} {...S} />
      <line x1={34} y1={108} x2={128} y2={34} {...S} />
      <rect x={96} y={30} width={30} height={9} rx={3} {...METAL} transform="rotate(-38 111 35)" />
      <rect x={100} y={18} width={8} height={34} rx={3} {...PAD2} transform="rotate(52 104 35)" />
      <rect x={24} y={78} width={40} height={9} rx={4.5} {...PAD} transform="rotate(-38 44 82)" />
      <rect x={30} y={58} width={9} height={30} rx={4.5} {...PAD} transform="rotate(52 34 73)" />
      <circle cx={110} cy={24} r={9} {...METAL} />
      <Floor />
    </g>
  ),
  leg_extension: (
    <g>
      <Seat x={40} y={70} w={40} backH={44} />
      <path d="M80 74 L98 74 L98 100" {...S} />
      <circle cx={98} cy={100} r={6} {...PAD2} />
      <circle cx={80} cy={74} r={4} fill="var(--ink)" fillOpacity={0.6} />
      <Stack />
      <Floor />
    </g>
  ),
  leg_curl_assis: (
    <g>
      <Seat x={36} y={70} w={40} backH={44} />
      <rect x={58} y={56} width={30} height={7} rx={3.5} {...PAD2} />
      <path d="M78 74 L100 74 L100 64" {...S} />
      <circle cx={100} cy={64} r={6} {...PAD2} />
      <Stack />
      <Floor />
    </g>
  ),
  leg_curl_allonge: (
    <g>
      <path d="M18 74 L90 74 L104 66" fill="none" stroke="var(--sage-strong)" strokeWidth={10} strokeLinecap="round" />
      <line x1={40} y1={78} x2={40} y2={110} {...S} />
      <line x1={86} y1={78} x2={86} y2={110} {...S} />
      <path d="M100 70 L114 84" {...S} />
      <circle cx={114} cy={86} r={6} {...PAD2} />
      <Stack x={130} />
      <Floor />
    </g>
  ),
  machine_abducteurs: (
    <g>
      <Seat x={56} y={72} w={44} backH={46} />
      <rect x={42} y={58} width={9} height={30} rx={4.5} {...PAD2} transform="rotate(-14 46 72)" />
      <rect x={104} y={58} width={9} height={30} rx={4.5} {...PAD2} transform="rotate(14 108 72)" />
      <path d="M60 64 L46 62 M96 64 L110 62" {...S} />
      <text x={78} y={22} textAnchor="middle" fontSize={16} fill="var(--sage-strong)">⟵ ⟶</text>
      <Floor />
    </g>
  ),
  machine_adducteurs: (
    <g>
      <Seat x={56} y={72} w={44} backH={46} />
      <rect x={40} y={58} width={9} height={30} rx={4.5} {...PAD2} transform="rotate(-24 44 72)" />
      <rect x={106} y={58} width={9} height={30} rx={4.5} {...PAD2} transform="rotate(24 110 72)" />
      <path d="M60 64 L44 58 M96 64 L112 58" {...S} />
      <text x={78} y={22} textAnchor="middle" fontSize={16} fill="var(--sage-strong)">⟶ ⟵</text>
      <Floor />
    </g>
  ),
  hip_thrust: (
    <g>
      <rect x={22} y={62} width={44} height={12} rx={6} {...PAD} />
      <line x1={44} y1={74} x2={44} y2={110} {...S} />
      <path d="M60 52 Q84 40 108 52" stroke="var(--lavender)" strokeWidth={8} fill="none" strokeLinecap="round" />
      <path d="M60 52 L52 30 M108 52 L116 30" {...S} />
      <rect x={96} y={96} width={40} height={8} rx={3} {...METAL} />
      <Floor />
    </g>
  ),
  glute_machine: (
    <g>
      <line x1={40} y1={20} x2={40} y2={110} {...S} />
      <rect x={44} y={40} width={34} height={10} rx={5} {...PAD} />
      <rect x={44} y={58} width={26} height={8} rx={4} {...PAD} />
      <path d="M70 80 L104 70" {...S} />
      <rect x={98} y={60} width={8} height={22} rx={3} {...PAD2} transform="rotate(-18 102 71)" />
      <circle cx={70} cy={80} r={4} fill="var(--ink)" fillOpacity={0.6} />
      <Stack x={128} />
      <Floor />
    </g>
  ),
  chest_press: (
    <g>
      <Seat x={38} y={74} w={34} backH={50} />
      <path d="M44 46 L78 46 L84 52" {...S} />
      <rect x={80} y={44} width={14} height={8} rx={4} {...PAD2} />
      <path d="M44 32 L60 32 L60 46" {...S} />
      <Stack />
      <Floor />
    </g>
  ),
  shoulder_press: (
    <g>
      <Seat x={46} y={76} w={34} backH={54} />
      <path d="M50 22 L76 22 L76 34" {...S} />
      <rect x={70} y={30} width={14} height={8} rx={4} {...PAD2} />
      <path d="M52 22 L52 40" {...S} />
      <Stack />
      <Floor />
    </g>
  ),
  pec_deck: (
    <g>
      <Seat x={58} y={76} w={34} backH={52} />
      <path d="M62 30 Q40 32 34 52" {...S} />
      <path d="M88 30 Q110 32 116 52" {...S} />
      <rect x={30} y={46} width={8} height={22} rx={4} {...PAD2} />
      <rect x={112} y={46} width={8} height={22} rx={4} {...PAD2} />
      <line x1={62} y1={30} x2={88} y2={30} {...S} />
      <Floor />
    </g>
  ),
  tirage_vertical: (
    <g>
      <line x1={110} y1={10} x2={110} y2={110} {...S} />
      <line x1={70} y1={10} x2={112} y2={10} {...S} />
      <line x1={72} y1={10} x2={72} y2={30} {...CABLE} />
      <path d="M48 30 Q72 24 96 30" stroke="var(--ink)" strokeOpacity={0.7} strokeWidth={4} fill="none" strokeLinecap="round" />
      <Seat x={56} y={86} w={30} back={false} />
      <rect x={56} y={70} width={30} height={7} rx={3.5} {...PAD2} />
      <Stack x={124} top={10} />
      <Floor />
    </g>
  ),
  tirage_horizontal: (
    <g>
      <rect x={20} y={80} width={60} height={9} rx={4.5} {...PAD} />
      <line x1={30} y1={89} x2={30} y2={110} {...S} />
      <line x1={70} y1={89} x2={70} y2={110} {...S} />
      <rect x={92} y={76} width={8} height={30} rx={3} {...METAL} />
      <line x1={80} y1={62} x2={124} y2={62} {...CABLE} />
      <path d="M74 56 L80 62 L74 68" stroke="var(--ink)" strokeOpacity={0.7} strokeWidth={4} fill="none" strokeLinecap="round" />
      <Stack x={126} />
      <Floor />
    </g>
  ),
  poulie: (
    <g>
      <rect x={24} y={10} width={10} height={100} rx={3} {...METAL} />
      <rect x={126} y={10} width={10} height={100} rx={3} {...METAL} />
      <line x1={34} y1={14} x2={126} y2={14} {...S} />
      <circle cx={38} cy={40} r={5} fill="var(--ink)" fillOpacity={0.6} />
      <circle cx={122} cy={40} r={5} fill="var(--ink)" fillOpacity={0.6} />
      <path d="M38 40 L66 64" {...CABLE} />
      <path d="M122 40 L94 64" {...CABLE} />
      <circle cx={66} cy={66} r={4} {...PAD2} />
      <circle cx={94} cy={66} r={4} {...PAD2} />
      <Floor />
    </g>
  ),
  smith: (
    <g>
      <rect x={20} y={10} width={120} height={100} rx={4} fill="none" stroke="var(--ink)" strokeOpacity={0.5} strokeWidth={3} />
      <line x1={46} y1={10} x2={46} y2={110} {...S} />
      <line x1={114} y1={10} x2={114} y2={110} {...S} />
      <line x1={14} y1={46} x2={146} y2={46} stroke="var(--ink)" strokeOpacity={0.75} strokeWidth={5} strokeLinecap="round" />
      <rect x={20} y={34} width={10} height={24} rx={2} {...PAD2} />
      <rect x={130} y={34} width={10} height={24} rx={2} {...PAD2} />
      <rect x={40} y={86} width={12} height={5} rx={2} {...METAL} />
      <rect x={108} y={86} width={12} height={5} rx={2} {...METAL} />
      <Floor />
    </g>
  ),
  banc: (
    <g>
      <rect x={30} y={72} width={64} height={10} rx={5} {...PAD} />
      <rect x={86} y={40} width={10} height={40} rx={5} {...PAD} transform="rotate(32 91 76)" />
      <path d="M40 82 L34 110 M84 82 L92 110" {...S} />
      <line x1={26} y1={110} x2={100} y2={110} {...S} />
      <Floor />
    </g>
  ),
  halteres: (
    <g>
      <Dumbbell x={50} y={44} />
      <Dumbbell x={66} y={82} s={0.85} />
      <Floor />
    </g>
  ),
  kettlebell: (
    <g>
      <path d="M64 46 Q64 22 80 22 Q96 22 96 46" stroke="var(--ink)" strokeOpacity={0.7} strokeWidth={7} fill="none" />
      <circle cx={80} cy={74} r={30} {...PAD} />
      <rect x={66} y={100} width={28} height={6} rx={3} fill="var(--sage-strong)" />
      <Floor />
    </g>
  ),
  machine_abdos: (
    <g>
      <Seat x={42} y={78} w={34} backH={50} />
      <path d="M50 28 Q76 22 90 40" {...S} />
      <rect x={82} y={36} width={9} height={22} rx={4.5} {...PAD2} transform="rotate(-20 86 47)" />
      <rect x={70} y={96} width={18} height={7} rx={3.5} {...PAD2} />
      <Stack />
      <Floor />
    </g>
  ),
  chaise_romaine: (
    <g>
      <rect x={52} y={36} width={14} height={46} rx={7} {...PAD} transform="rotate(45 59 59)" />
      <path d="M48 76 L100 104 M100 104 L118 104" {...S} />
      <path d="M48 76 L40 110 M74 92 L74 110" {...S} />
      <circle cx={104} cy={92} r={6} {...PAD2} />
      <circle cx={116} cy={92} r={6} {...PAD2} />
      <Floor />
    </g>
  ),
  tapis_course: (
    <g>
      <path d="M18 98 L120 98 Q130 98 130 92" stroke="var(--sage-strong)" strokeWidth={10} strokeLinecap="round" fill="none" />
      <line x1={120} y1={92} x2={128} y2={34} {...S} />
      <rect x={112} y={20} width={30} height={16} rx={4} {...PAD2} />
      <line x1={104} y1={60} x2={128} y2={56} {...S} />
      <Floor />
    </g>
  ),
  elliptique: (
    <g>
      <path d="M20 104 L130 104" stroke="var(--ink)" strokeOpacity={0.6} strokeWidth={6} strokeLinecap="round" />
      <circle cx={34} cy={88} r={14} {...METAL} />
      <path d="M40 92 L88 80 L110 96" {...S} />
      <rect x={70} y={74} width={22} height={6} rx={3} {...PAD} />
      <path d="M112 100 L112 26 M100 22 L108 60 M124 22 L116 60" {...S} />
      <rect x={104} y={14} width={18} height={10} rx={3} {...PAD2} />
      <Floor />
    </g>
  ),
  velo: (
    <g>
      <circle cx={112} cy={86} r={16} {...METAL} />
      <path d="M50 104 L118 104 M58 104 L66 52 L112 86 M66 52 L106 52 L112 30" {...S} />
      <rect x={52} y={44} width={24} height={8} rx={4} {...PAD} />
      <rect x={104} y={24} width={18} height={7} rx={3.5} {...PAD2} />
      <circle cx={86} cy={74} r={5} fill="var(--ink)" fillOpacity={0.6} />
      <Floor />
    </g>
  ),
  rameur: (
    <g>
      <line x1={20} y1={96} x2={120} y2={96} stroke="var(--ink)" strokeOpacity={0.7} strokeWidth={5} strokeLinecap="round" />
      <circle cx={128} cy={82} r={18} {...METAL} />
      <rect x={50} y={86} width={22} height={8} rx={4} {...PAD} />
      <rect x={100} y={80} width={10} height={14} rx={3} {...PAD2} transform="rotate(-20 105 87)" />
      <line x1={112} y1={72} x2={84} y2={70} {...CABLE} />
      <line x1={84} y1={64} x2={84} y2={76} stroke="var(--ink)" strokeOpacity={0.7} strokeWidth={4} strokeLinecap="round" />
      <path d="M24 96 L20 110 M116 96 L120 110" {...S} />
      <Floor />
    </g>
  ),
  escalier: (
    <g>
      <path d="M30 104 L30 90 L50 90 L50 76 L70 76 L70 62 L90 62 L90 104 Z" {...PAD} />
      <path d="M96 104 L96 20 M56 30 L96 30 M62 44 L96 44" {...S} />
      <rect x={92} y={10} width={26} height={14} rx={4} {...PAD2} />
      <Floor />
    </g>
  ),
  tapis_sol: (
    <g>
      <rect x={18} y={88} width={100} height={12} rx={4} {...PAD} />
      <circle cx={124} cy={86} r={16} {...PAD} />
      <circle cx={124} cy={86} r={9} fill="none" stroke="var(--sage-strong)" strokeWidth={2} />
      <Floor />
    </g>
  ),
  poids_corps: (
    <g>
      <circle cx={80} cy={26} r={10} {...PAD2} />
      <path d="M80 38 L80 72 M80 46 L60 62 M80 46 L100 62 M80 72 L66 104 M80 72 L94 104" {...S} />
      <Floor />
    </g>
  ),
}

export function EquipmentIllustration({ id, className }: { id: EquipmentId; className?: string }) {
  return (
    <svg viewBox="0 0 160 120" className={cx('h-full w-full', className)} role="img" aria-label="Illustration schématique de l’équipement">
      {ART[id]}
    </svg>
  )
}

/** Photo de la machine (si ajoutée par l'utilisatrice), sinon illustration */
export function MachineVisual({ id, className, rounded = 'rounded-3xl', showCaption }: { id: EquipmentId; className?: string; rounded?: string; showCaption?: boolean }) {
  const photos = useMachinePhotos()
  const photo = photos?.find((p) => p.equipmentId === id)
  const url = useBlobUrl(photo?.blob)
  return (
    <figure className={cx('relative overflow-hidden bg-gradient-to-br from-sand-soft to-sage-soft', rounded, className)}>
      {url ? (
        <img src={url} alt="Photo de la machine (ajoutée par vous)" className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center p-3">
          <EquipmentIllustration id={id} />
        </div>
      )}
      {showCaption && (
        <figcaption className="absolute bottom-2 left-2 rounded-full bg-surface/85 px-2.5 py-1 text-[11px] font-medium text-muted backdrop-blur">
          {url ? 'Votre photo' : 'Illustration schématique'}
        </figcaption>
      )}
    </figure>
  )
}
