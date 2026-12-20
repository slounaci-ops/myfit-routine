import type { MovementPattern } from '../data/types'
import { cx } from './ui'

/**
 * Illustration animée du mouvement : silhouette « fil de fer » qui passe de la
 * position de départ à la position d'arrivée. Dessinée pour l'application.
 */

type P = [number, number]
interface Pose {
  h: P // tête
  s: P // épaule
  e: P // coude
  w: P // main
  hip: P
  k: P // genou
  f: P // pied
  k2?: P
  f2?: P
  e2?: P
  w2?: P
}

type Prop = 'sol' | 'siege' | 'banc' | 'roue' | 'tapis' | 'presse'

const STAND: Pose = { h: [50, 14], s: [50, 25], e: [50, 40], w: [50, 54], hip: [50, 55], k: [50, 73], f: [50, 92] }

const POSES: Record<MovementPattern, { a: Pose; b: Pose; props?: Prop[] }> = {
  squat: {
    a: { h: [50, 14], s: [50, 25], e: [58, 33], w: [66, 34], hip: [50, 55], k: [52, 73], f: [50, 92] },
    b: { h: [58, 36], s: [55, 46], e: [64, 50], w: [72, 50], hip: [36, 66], k: [58, 70], f: [50, 92] },
  },
  presse: {
    a: { h: [16, 44], s: [22, 52], e: [28, 60], w: [32, 68], hip: [36, 74], k: [52, 56], f: [64, 70] },
    b: { h: [16, 44], s: [22, 52], e: [28, 60], w: [32, 68], hip: [36, 74], k: [58, 62], f: [80, 50] },
    props: ['presse'],
  },
  charniere: {
    a: { ...STAND },
    b: { h: [76, 36], s: [68, 38], e: [68, 52], w: [68, 66], hip: [44, 55], k: [48, 73], f: [50, 92] },
  },
  fente: {
    a: { h: [50, 14], s: [50, 25], e: [50, 40], w: [50, 54], hip: [50, 55], k: [58, 73], f: [62, 92], k2: [43, 73], f2: [36, 92] },
    b: { h: [48, 28], s: [48, 39], e: [48, 53], w: [48, 66], hip: [48, 67], k: [66, 70], f: [66, 92], k2: [40, 88], f2: [26, 92] },
  },
  pont: {
    a: { h: [12, 84], s: [22, 86], e: [28, 90], w: [36, 90], hip: [46, 88], k: [60, 70], f: [66, 90] },
    b: { h: [12, 84], s: [22, 84], e: [28, 90], w: [36, 90], hip: [44, 70], k: [62, 64], f: [66, 90] },
    props: ['tapis'],
  },
  extension_jambe: {
    a: { h: [38, 18], s: [38, 30], e: [42, 44], w: [46, 54], hip: [38, 58], k: [58, 58], f: [58, 80] },
    b: { h: [38, 18], s: [38, 30], e: [42, 44], w: [46, 54], hip: [38, 58], k: [58, 58], f: [78, 56] },
    props: ['siege'],
  },
  curl_jambe: {
    a: { h: [38, 18], s: [38, 30], e: [42, 44], w: [46, 54], hip: [38, 58], k: [58, 58], f: [78, 58] },
    b: { h: [38, 18], s: [38, 30], e: [42, 44], w: [46, 54], hip: [38, 58], k: [58, 58], f: [52, 78] },
    props: ['siege'],
  },
  abduction: {
    a: { h: [50, 16], s: [50, 28], e: [40, 44], w: [38, 58], e2: [60, 44], w2: [62, 58], hip: [50, 60], k: [44, 70], f: [44, 90], k2: [56, 70], f2: [56, 90] },
    b: { h: [50, 16], s: [50, 28], e: [40, 44], w: [38, 58], e2: [60, 44], w2: [62, 58], hip: [50, 60], k: [30, 68], f: [26, 88], k2: [70, 68], f2: [74, 88] },
  },
  adduction: {
    a: { h: [50, 16], s: [50, 28], e: [40, 44], w: [38, 58], e2: [60, 44], w2: [62, 58], hip: [50, 60], k: [30, 68], f: [26, 88], k2: [70, 68], f2: [74, 88] },
    b: { h: [50, 16], s: [50, 28], e: [40, 44], w: [38, 58], e2: [60, 44], w2: [62, 58], hip: [50, 60], k: [44, 70], f: [44, 90], k2: [56, 70], f2: [56, 90] },
  },
  kickback: {
    a: { h: [74, 30], s: [66, 36], e: [70, 50], w: [74, 60], hip: [42, 50], k: [46, 70], f: [46, 92], k2: [44, 70], f2: [40, 90] },
    b: { h: [74, 30], s: [66, 36], e: [70, 50], w: [74, 60], hip: [42, 50], k: [46, 70], f: [46, 92], k2: [24, 44], f2: [8, 50] },
  },
  pousse_horizontale: {
    a: { h: [38, 18], s: [38, 30], e: [28, 38], w: [46, 32], hip: [38, 58], k: [58, 58], f: [58, 82] },
    b: { h: [38, 18], s: [38, 30], e: [54, 32], w: [70, 31], hip: [38, 58], k: [58, 58], f: [58, 82] },
    props: ['siege'],
  },
  pousse_verticale: {
    a: { h: [40, 22], s: [40, 34], e: [50, 42], w: [48, 28], hip: [40, 62], k: [60, 62], f: [60, 86] },
    b: { h: [40, 22], s: [40, 34], e: [46, 20], w: [46, 6], hip: [40, 62], k: [60, 62], f: [60, 86] },
    props: ['siege'],
  },
  ecarte: {
    a: { h: [50, 16], s: [50, 28], e: [30, 34], w: [18, 30], e2: [70, 34], w2: [82, 30], hip: [50, 60], k: [42, 66], f: [42, 88], k2: [58, 66], f2: [58, 88] },
    b: { h: [50, 16], s: [50, 28], e: [38, 38], w: [48, 36], e2: [62, 38], w2: [52, 36], hip: [50, 60], k: [42, 66], f: [42, 88], k2: [58, 66], f2: [58, 88] },
  },
  tirage_vertical: {
    a: { h: [40, 24], s: [40, 36], e: [44, 20], w: [46, 6], hip: [40, 64], k: [60, 64], f: [60, 88] },
    b: { h: [38, 24], s: [40, 36], e: [32, 50], w: [44, 40], hip: [40, 64], k: [60, 64], f: [60, 88] },
    props: ['siege'],
  },
  tirage_horizontal: {
    a: { h: [42, 22], s: [40, 34], e: [56, 38], w: [72, 40], hip: [36, 62], k: [56, 54], f: [74, 66] },
    b: { h: [36, 22], s: [36, 34], e: [24, 46], w: [46, 46], hip: [36, 62], k: [56, 54], f: [74, 66] },
    props: ['banc'],
  },
  curl_bras: {
    a: { ...STAND, e: [51, 40], w: [53, 56] },
    b: { ...STAND, e: [51, 40], w: [60, 26] },
  },
  extension_triceps: {
    a: { ...STAND, e: [52, 40], w: [64, 34] },
    b: { ...STAND, e: [52, 40], w: [56, 56] },
  },
  elevation_laterale: {
    a: { h: [50, 14], s: [50, 26], e: [42, 40], w: [40, 54], e2: [58, 40], w2: [60, 54], hip: [50, 55], k: [46, 73], f: [46, 92], k2: [54, 73], f2: [54, 92] },
    b: { h: [50, 14], s: [50, 26], e: [34, 28], w: [20, 28], e2: [66, 28], w2: [80, 28], hip: [50, 55], k: [46, 73], f: [46, 92], k2: [54, 73], f2: [54, 92] },
  },
  crunch: {
    a: { h: [16, 80], s: [24, 84], e: [30, 76], w: [20, 74], hip: [48, 86], k: [60, 70], f: [72, 88] },
    b: { h: [30, 64], s: [34, 72], e: [42, 66], w: [32, 62], hip: [48, 86], k: [60, 70], f: [72, 88] },
    props: ['tapis'],
  },
  planche: {
    a: { h: [80, 62], s: [72, 66], e: [72, 82], w: [82, 84], hip: [44, 69], k: [28, 74], f: [10, 82] },
    b: { h: [80, 61], s: [72, 65], e: [72, 82], w: [82, 84], hip: [44, 66], k: [28, 72], f: [10, 82] },
    props: ['tapis'],
  },
  rotation: {
    a: { h: [50, 14], s: [50, 26], e: [62, 18], w: [74, 8], hip: [50, 56], k: [42, 74], f: [38, 92], k2: [58, 74], f2: [62, 92] },
    b: { h: [48, 15], s: [50, 26], e: [38, 44], w: [28, 58], hip: [50, 56], k: [42, 74], f: [38, 92], k2: [58, 74], f2: [62, 92] },
  },
  marche: {
    a: { h: [50, 14], s: [50, 25], e: [44, 38], w: [50, 48], e2: [56, 38], w2: [62, 46], hip: [50, 55], k: [58, 72], f: [60, 92], k2: [46, 73], f2: [38, 90] },
    b: { h: [50, 14], s: [50, 25], e: [56, 38], w: [62, 46], e2: [44, 38], w2: [50, 48], hip: [50, 55], k: [46, 73], f: [38, 90], k2: [58, 72], f2: [60, 92] },
    props: ['sol'],
  },
  pedalage: {
    a: { h: [48, 14], s: [50, 26], e: [62, 34], w: [72, 36], hip: [38, 50], k: [58, 46], f: [56, 64], k2: [54, 60], f2: [48, 78] },
    b: { h: [48, 14], s: [50, 26], e: [62, 34], w: [72, 36], hip: [38, 50], k: [54, 60], f: [48, 78], k2: [58, 46], f2: [56, 64] },
    props: ['roue'],
  },
  rame: {
    a: { h: [60, 44], s: [56, 54], e: [68, 62], w: [78, 60], hip: [42, 80], k: [60, 62], f: [74, 84] },
    b: { h: [28, 44], s: [34, 54], e: [26, 66], w: [46, 66], hip: [44, 80], k: [64, 78], f: [82, 84] },
    props: ['sol'],
  },
  mollets: {
    a: { ...STAND },
    b: { h: [50, 8], s: [50, 19], e: [50, 34], w: [50, 48], hip: [50, 49], k: [50, 67], f: [50, 86] },
    props: ['sol'],
  },
  etirement: {
    a: { h: [38, 48], s: [38, 58], e: [48, 64], w: [58, 70], hip: [36, 84], k: [62, 84], f: [86, 84] },
    b: { h: [60, 70], s: [54, 74], e: [68, 78], w: [82, 80], hip: [36, 84], k: [62, 84], f: [86, 84] },
    props: ['tapis'],
  },
  mobilite: {
    a: { ...STAND, e: [46, 14], w: [48, 2] },
    b: { ...STAND, e: [62, 36], w: [66, 50] },
  },
}

const SPLINES = '0.4 0 0.2 1;0 0 1 1;0.4 0 0.2 1;0 0 1 1'

const pt = (p: P) => `${p[0]},${p[1]}`

function lines(p: Pose) {
  return {
    arm: [p.s, p.e, p.w].map(pt).join(' '),
    arm2: [p.s, p.e2 ?? p.e, p.w2 ?? p.w].map(pt).join(' '),
    body: [p.s, p.hip].map(pt).join(' '),
    leg: [p.hip, p.k, p.f].map(pt).join(' '),
    leg2: [p.hip, p.k2 ?? p.k, p.f2 ?? p.f].map(pt).join(' '),
  }
}

export function MovementIllustration({ pattern, className, animate = true }: { pattern: MovementPattern; className?: string; animate?: boolean }) {
  const { a, b, props = [] } = POSES[pattern] ?? POSES.mobilite
  const la = lines(a)
  const lb = lines(b)
  const dur = '3.2s'
  const anim = (attr: string, va: string, vb: string) =>
    animate ? (
      <animate attributeName={attr} values={`${va};${vb};${vb};${va};${va}`} keyTimes="0;0.4;0.5;0.9;1" dur={dur} repeatCount="indefinite" calcMode="spline" keySplines={SPLINES} />
    ) : null
  const limb = (key: keyof ReturnType<typeof lines>, color: string, width: number, opacity = 1) => (
    <polyline points={la[key]} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" opacity={opacity}>
      {anim('points', la[key], lb[key])}
    </polyline>
  )
  return (
    <svg viewBox="0 0 100 100" className={cx('h-full w-full', className)} role="img" aria-label="Illustration animée du mouvement (départ → arrivée)">
      {props.includes('presse') && <path d="M10 40 L30 80 L44 80" stroke="var(--sand)" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" fill="none" />}
      {props.includes('presse') && <line x1={66} y1={78} x2={88} y2={46} stroke="var(--sand)" strokeWidth={5} strokeLinecap="round"><animate attributeName="x1" values="60;74;74;60;60" keyTimes="0;0.4;0.5;0.9;1" dur="3.2s" repeatCount="indefinite" /><animate attributeName="x2" values="76;90;90;76;76" keyTimes="0;0.4;0.5;0.9;1" dur="3.2s" repeatCount="indefinite" /><animate attributeName="y1" values="80;66;66;80;80" keyTimes="0;0.4;0.5;0.9;1" dur="3.2s" repeatCount="indefinite" /><animate attributeName="y2" values="58;44;44;58;58" keyTimes="0;0.4;0.5;0.9;1" dur="3.2s" repeatCount="indefinite" /></line>}
      {props.includes('siege') && <rect x={26} y={58} width={22} height={5} rx={2.5} fill="var(--sand)" />}
      {props.includes('siege') && <rect x={30} y={22} width={5} height={40} rx={2.5} fill="var(--sand)" />}
      {props.includes('banc') && <rect x={22} y={63} width={30} height={5} rx={2.5} fill="var(--sand)" />}
      {props.includes('tapis') && <rect x={4} y={91} width={92} height={4} rx={2} fill="var(--sage-soft)" />}
      {props.includes('roue') && <circle cx={70} cy={74} r={12} fill="none" stroke="var(--sand)" strokeWidth={3} />}
      <line x1={4} y1={93.5} x2={96} y2={93.5} stroke="var(--line)" strokeWidth={1.5} strokeLinecap="round" />
      {limb('arm2', 'var(--lavender)', 5, 0.75)}
      {limb('leg2', 'var(--sage)', 6, 0.6)}
      {limb('body', 'var(--sage-strong)', 7)}
      {limb('leg', 'var(--sage-strong)', 6)}
      {limb('arm', 'var(--lavender)', 5)}
      <circle cx={a.h[0]} cy={a.h[1]} r={6.5} fill="var(--sage-strong)">
        {animate && (
          <>
            <animate attributeName="cx" values={`${a.h[0]};${b.h[0]};${b.h[0]};${a.h[0]};${a.h[0]}`} keyTimes="0;0.4;0.5;0.9;1" dur={dur} repeatCount="indefinite" calcMode="spline" keySplines={SPLINES} />
            <animate attributeName="cy" values={`${a.h[1]};${b.h[1]};${b.h[1]};${a.h[1]};${a.h[1]}`} keyTimes="0;0.4;0.5;0.9;1" dur={dur} repeatCount="indefinite" calcMode="spline" keySplines={SPLINES} />
          </>
        )}
      </circle>
    </svg>
  )
}
