import type { ReactNode } from 'react'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Card } from './ui'

const axis = { tick: { fontSize: 11, fill: 'var(--muted)' }, tickLine: false, axisLine: false } as const
const tooltipStyle = {
  contentStyle: { borderRadius: 16, border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--ink)', fontSize: 13, boxShadow: 'var(--shadow)' },
  labelStyle: { color: 'var(--muted)', marginBottom: 2 },
  cursor: { fill: 'var(--surface-2)' },
}

export function ChartCard({ title, subtitle, children, empty, emptyText = 'Pas encore assez de données. Elles apparaîtront après vos prochaines séances.' }: { title: string; subtitle?: ReactNode; children: ReactNode; empty?: boolean; emptyText?: string }) {
  return (
    <Card className="p-4">
      <p className="font-display text-lg font-semibold">{title}</p>
      {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
      <div className="mt-3 h-52">{empty ? <div className="flex h-full items-center justify-center rounded-2xl bg-surface-2 px-6 text-center text-sm text-muted">{emptyText}</div> : children}</div>
    </Card>
  )
}

export function SimpleBar<T extends object>({ data, x, y, name, unit, color = 'var(--sage-strong)', layout = 'horizontal' }: { data: T[]; x: string; y: string; name: string; unit?: string; color?: string; layout?: 'horizontal' | 'vertical' }) {
  if (layout === 'vertical') {
    return (
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 12, left: 6, bottom: 0 }}>
          <XAxis type="number" {...axis} allowDecimals={false} />
          <YAxis type="category" dataKey={x} {...axis} width={76} />
          <Tooltip {...tooltipStyle} formatter={(v) => [`${v}${unit ?? ''}`, name]} />
          <Bar dataKey={y} fill={color} radius={[0, 8, 8, 0]} barSize={14} />
        </BarChart>
      </ResponsiveContainer>
    )
  }
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 8, right: 4, left: -22, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="3 5" />
        <XAxis dataKey={x} {...axis} interval="preserveStartEnd" />
        <YAxis {...axis} allowDecimals={false} />
        <Tooltip {...tooltipStyle} formatter={(v) => [`${v}${unit ?? ''}`, name]} />
        <Bar dataKey={y} fill={color} radius={[8, 8, 3, 3]} maxBarSize={26} />
      </BarChart>
    </ResponsiveContainer>
  )
}

export function SimpleLine<T extends object>({ data, x, y, name, unit, color = 'var(--sage-strong)', domain }: { data: T[]; x: string; y: string; name: string; unit?: string; color?: string; domain?: [number, number] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="3 5" />
        <XAxis dataKey={x} {...axis} interval="preserveStartEnd" />
        <YAxis {...axis} domain={domain ?? ['auto', 'auto']} allowDecimals={false} />
        <Tooltip {...tooltipStyle} cursor={{ stroke: 'var(--line)' }} formatter={(v) => [`${v}${unit ?? ''}`, name]} />
        <Line type="monotone" dataKey={y} stroke={color} strokeWidth={3} dot={{ r: 3.5, fill: color, strokeWidth: 0 }} activeDot={{ r: 6 }} connectNulls />
      </LineChart>
    </ResponsiveContainer>
  )
}
