'use client'
import { useState, type ReactNode } from 'react'
import { euro } from '@/lib/event'
type Seg = { label: string; value: number; color: string }
export const COL = { or: 'var(--g-or)', bleu: 'var(--g-bleu)', reste: 'var(--g-reste)' }
export const Legend = ({ items }: { items: [string, string][] }) => <ul className="mb-4 flex flex-wrap gap-x-5 gap-y-1 text-[14px]">{items.map(([l, c]) => <li key={l} className="flex items-center gap-2"><span className="size-3 rounded-[3px]" style={{ background: c }} />{l}</li>)}</ul>
/** Barre empilée horizontale ; le détail apparaît au survol et au clavier. */
export function Stack({ segs, max, height = 16, name }: { segs: Seg[]; max: number; height?: number; name: string }) {
  const [on, setOn] = useState<number | null>(null), shown = segs.filter((s) => s.value > 0)
  return <div className="relative" tabIndex={0} role="img" aria-label={`${name} : ${segs.map((s) => `${s.label} ${euro(s.value)}`).join(', ')}`} onFocus={() => setOn(-1)} onBlur={() => setOn(null)} onMouseLeave={() => setOn(null)}>
    <div className="flex gap-[2px]" style={{ height }}>{shown.map((s, i) => <div key={s.label} onMouseEnter={() => setOn(i)} style={{ width: `${max ? (s.value / max) * 100 : 0}%`, minWidth: 3, background: s.color, borderRadius: i === shown.length - 1 ? '0 4px 4px 0' : 0, opacity: on === null || on === -1 || on === i ? 1 : 0.6 }} />)}</div>
    {on !== null && <div role="tooltip" className="pointer-events-none absolute bottom-full left-0 z-10 mb-2 rounded-md bg-[#1d1d23] px-3 py-2 text-[14px] whitespace-nowrap text-white shadow-lg"><div className="mb-0.5 font-semibold">{name}</div>{segs.map((s) => <div key={s.label} className="flex items-center gap-2"><span className="size-2.5 rounded-[2px]" style={{ background: s.color }} /><span className="tabular-nums">{euro(s.value)}</span><span className="text-[#c6c6ce]">{s.label}</span></div>)}</div>}
  </div>
}
export const Stat = ({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'rouge' | 'vert' }) => <div className="min-w-0"><div className="text-[14px] text-doux">{label}</div><div className={`font-titre text-[27px] leading-tight font-bold ${tone === 'rouge' ? 'text-rouge' : tone === 'vert' ? 'text-vert' : ''}`}>{value}</div>{sub && <div className="text-[13.5px] text-doux">{sub}</div>}</div>
