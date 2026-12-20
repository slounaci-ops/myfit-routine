import { cx } from './ui'

/** Illustration décorative (formes organiques, feuilles, silhouette en mouvement) */
export function HeroArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 320 220" className={cx('h-auto w-full', className)} aria-hidden="true">
      <defs>
        <linearGradient id="hg1" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="var(--sage-soft)" />
          <stop offset="1" stopColor="var(--lavender-soft)" />
        </linearGradient>
      </defs>
      <path d="M40 160 C20 90 80 30 160 36 C240 42 300 90 286 150 C272 206 200 214 150 206 C96 198 56 214 40 160 Z" fill="url(#hg1)" />
      <circle cx={250} cy={58} r={22} fill="var(--sand)" opacity={0.55} />
      <g fill="var(--sage)" opacity={0.9}>
        <path d="M58 170 C44 140 54 112 78 98 C82 126 76 152 58 170 Z" />
        <path d="M62 172 C74 148 98 138 122 142 C108 164 86 176 62 172 Z" opacity={0.7} />
      </g>
      <path d="M60 172 C70 140 76 120 78 100" stroke="var(--sage-strong)" strokeWidth={2} fill="none" />
      {/* silhouette en posture d'étirement */}
      <g stroke="var(--sage-strong)" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <circle cx={176} cy={62} r={11} fill="var(--sage-strong)" stroke="none" />
        <path d="M174 76 L166 124" strokeWidth={11} />
        <path d="M172 82 L196 58 L214 40" strokeWidth={7} stroke="var(--lavender)" />
        <path d="M170 84 L146 70 L130 52" strokeWidth={7} stroke="var(--lavender)" />
        <path d="M166 124 L196 146 L226 150" strokeWidth={9} />
        <path d="M166 124 L150 160 L150 190" strokeWidth={9} />
      </g>
      <rect x={110} y={192} width={140} height={6} rx={3} fill="var(--sand)" opacity={0.8} />
      <g fill="var(--lavender)" opacity={0.7}>
        <circle cx={96} cy={60} r={4} />
        <circle cx={268} cy={120} r={5} />
        <circle cx={230} cy={186} r={3} />
      </g>
    </svg>
  )
}
