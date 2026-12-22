import { ChevronLeft, Minus, Plus, X } from 'lucide-react'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(' ')
}

type Variant = 'primary' | 'secondary' | 'soft' | 'lavender' | 'ghost' | 'danger' | 'outline'
type Size = 'sm' | 'md' | 'lg' | 'xl'

const VARIANT: Record<Variant, string> = {
  primary: 'bg-sage-strong text-on-accent shadow-soft hover:brightness-105 dark:bg-sage',
  secondary: 'bg-surface text-ink shadow-soft border border-line',
  soft: 'bg-sage-soft text-sage-strong',
  lavender: 'bg-lavender-soft text-ink',
  ghost: 'bg-transparent text-ink hover:bg-surface-2',
  danger: 'bg-rose-soft text-[#9a4a3a] dark:text-rose',
  outline: 'border border-line text-ink bg-transparent',
}
const SIZE: Record<Size, string> = {
  sm: 'h-9 px-3.5 text-sm rounded-xl gap-1.5',
  md: 'h-11 px-4.5 text-[15px] rounded-2xl gap-2',
  lg: 'h-14 px-6 text-base rounded-2xl gap-2.5',
  xl: 'h-16 px-7 text-lg rounded-3xl gap-3',
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  block?: boolean
  icon?: ReactNode
}

export function Button({ variant = 'primary', size = 'md', block, icon, className, children, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      className={cx(
        'inline-flex items-center justify-center font-semibold transition-all active:scale-[0.97] disabled:opacity-45 disabled:pointer-events-none select-none',
        VARIANT[variant],
        SIZE[size],
        block && 'w-full',
        className,
      )}
    >
      {icon}
      {children}
    </button>
  )
}

export function IconButton({ className, label, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...rest}
      className={cx('inline-flex h-11 w-11 items-center justify-center rounded-2xl text-ink transition active:scale-95 hover:bg-surface-2 disabled:opacity-40', className)}
    >
      {children}
    </button>
  )
}

export function Card({ className, children, onClick, as = 'div' }: { className?: string; children: ReactNode; onClick?: () => void; as?: 'div' | 'button' | 'section' }) {
  const Tag = as as 'div'
  return (
    <Tag
      onClick={onClick}
      {...(as === 'button' ? { type: 'button' } : {})}
      className={cx('rounded-3xl bg-surface p-4 shadow-soft border border-line/60 text-left', onClick && 'transition active:scale-[0.99] cursor-pointer w-full', className)}
    >
      {children}
    </Tag>
  )
}

export function Chip({
  selected,
  onClick,
  children,
  className,
  tone = 'sage',
}: {
  selected?: boolean
  onClick?: () => void
  children: ReactNode
  className?: string
  tone?: 'sage' | 'lavender'
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cx(
        'inline-flex min-h-10 items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-medium transition active:scale-95',
        selected
          ? tone === 'sage'
            ? 'border-sage-strong bg-sage-strong text-on-accent dark:border-sage dark:bg-sage'
            : 'border-lavender bg-lavender text-white dark:text-[#1a1c19]'
          : 'border-line bg-surface text-ink hover:border-sage',
        className,
      )}
    >
      {children}
    </button>
  )
}

export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  className,
}: {
  value: T
  options: { value: T; label: ReactNode }[]
  onChange: (v: T) => void
  className?: string
}) {
  return (
    <div className={cx('flex rounded-2xl bg-surface-2 p-1', className)} role="tablist">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="tab"
          aria-selected={o.value === value}
          onClick={() => onChange(o.value)}
          className={cx(
            'flex-1 rounded-xl px-2 py-2 text-sm font-semibold transition',
            o.value === value ? 'bg-surface text-ink shadow-soft' : 'text-muted',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; description?: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-3">
      <span>
        <span className="block font-medium">{label}</span>
        {description && <span className="block text-sm text-muted">{description}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cx('relative h-8 w-14 shrink-0 rounded-full transition', checked ? 'bg-sage-strong dark:bg-sage' : 'bg-line')}
      >
        <span className={cx('absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all', checked ? 'left-7' : 'left-1')} />
      </button>
    </label>
  )
}

export function Stepper({
  value,
  onChange,
  step = 1,
  min = 0,
  max = 9999,
  suffix,
  label,
}: {
  value: number
  onChange: (v: number) => void
  step?: number
  min?: number
  max?: number
  suffix?: string
  label?: string
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      {label && <span className="font-medium">{label}</span>}
      <div className="flex items-center gap-2">
        <IconButton label="Diminuer" className="bg-surface-2" onClick={() => onChange(Math.max(min, +(value - step).toFixed(2)))}>
          <Minus size={18} />
        </IconButton>
        <span className="min-w-16 text-center text-lg font-semibold tabular-nums">
          {value.toLocaleString('fr-FR')}
          {suffix && <span className="ml-0.5 text-sm font-medium text-muted">{suffix}</span>}
        </span>
        <IconButton label="Augmenter" className="bg-surface-2" onClick={() => onChange(Math.min(max, +(value + step).toFixed(2)))}>
          <Plus size={18} />
        </IconButton>
      </div>
    </div>
  )
}

export function Field({ label, hint, children }: { label: ReactNode; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-ink">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  )
}

export const inputClass =
  'w-full rounded-2xl border border-line bg-surface px-4 py-3 text-ink placeholder:text-muted/70 outline-none transition focus:border-sage focus:ring-4 focus:ring-sage/15'

export function PageHeader({ title, subtitle, back, right }: { title: ReactNode; subtitle?: ReactNode; back?: boolean | string; right?: ReactNode }) {
  const nav = useNavigate()
  return (
    <header className="pt-safe sticky top-0 z-20 -mx-5 mb-3 bg-bg/85 px-5 pb-3 backdrop-blur-xl">
      <div className="flex min-h-12 items-center gap-2">
        {back && (
          <IconButton label="Retour" className="-ml-2" onClick={() => (typeof back === 'string' ? nav(back) : nav(-1))}>
            <ChevronLeft size={26} />
          </IconButton>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-[26px] font-semibold leading-tight tracking-tight">{title}</h1>
          {subtitle && <p className="truncate text-sm text-muted">{subtitle}</p>}
        </div>
        {right}
      </div>
    </header>
  )
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-2.5 mt-6 flex items-end justify-between gap-2">
      <h2 className="font-display text-xl font-semibold tracking-tight">{children}</h2>
      {action}
    </div>
  )
}

export function Badge({ children, tone = 'sage', className }: { children: ReactNode; tone?: 'sage' | 'lavender' | 'sand' | 'rose' | 'neutral'; className?: string }) {
  const t = {
    sage: 'bg-sage-soft text-sage-strong',
    lavender: 'bg-lavender-soft text-ink',
    sand: 'bg-sand-soft text-ink',
    rose: 'bg-rose-soft text-[#9a4a3a] dark:text-rose',
    neutral: 'bg-surface-2 text-muted',
  }[tone]
  return <span className={cx('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold', t, className)}>{children}</span>
}

export function EmptyState({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-3xl border border-dashed border-line px-6 py-10 text-center">
      {icon && <div className="mb-3 text-sage">{icon}</div>}
      <p className="font-display text-lg font-semibold">{title}</p>
      {text && <p className="mt-1 max-w-xs text-sm text-muted">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function ProgressRing({ value, size = 64, stroke = 7, children, color = 'var(--sage-strong)' }: { value: number; size?: number; stroke?: number; children?: ReactNode; color?: string }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const v = Math.max(0, Math.min(1, value))
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-2)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v)}
          style={{ transition: 'stroke-dashoffset 0.6s ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  )
}

export function ProgressBar({ value, className }: { value: number; className?: string }) {
  return (
    <div className={cx('h-2 w-full overflow-hidden rounded-full bg-surface-2', className)}>
      <div className="h-full rounded-full bg-sage-strong transition-all duration-500 dark:bg-sage" style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} />
    </div>
  )
}

// ———————————————————————————— Feuille modale (bottom sheet)

export function Sheet({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])
  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true">
      <div className="animate-fade-in absolute inset-0 bg-black/35 backdrop-blur-[2px]" onClick={onClose} />
      <div className="animate-sheet-up relative flex max-h-[90dvh] w-full max-w-lg flex-col rounded-t-[2rem] bg-bg shadow-2xl sm:rounded-[2rem]">
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-line sm:hidden" />
        <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-3">
          <h3 className="font-display text-xl font-semibold">{title}</h3>
          <IconButton label="Fermer" onClick={onClose} className="-mr-2 bg-surface-2">
            <X size={20} />
          </IconButton>
        </div>
        <div className="overflow-y-auto px-5 pb-4">{children}</div>
        {footer && <div className="border-t border-line px-5 pt-3 pb-[max(env(safe-area-inset-bottom),1rem)]">{footer}</div>}
        {!footer && <div className="pb-[env(safe-area-inset-bottom)]" />}
      </div>
    </div>,
    document.body,
  )
}

// ———————————————————————————— Notifications (toasts) & confirmation

interface ToastItem {
  id: number
  text: string
}
interface ConfirmState {
  title: string
  text?: string
  confirmLabel?: string
  danger?: boolean
  resolve: (v: boolean) => void
}

const UIContext = createContext<{ toast: (t: string) => void; confirm: (o: Omit<ConfirmState, 'resolve'>) => Promise<boolean> }>({
  toast: () => {},
  confirm: async () => false,
})

export function UIProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [confirmState, setConfirm] = useState<ConfirmState | null>(null)
  const toast = useCallback((text: string) => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t.slice(-1), { id, text }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2400)
  }, [])
  const confirm = useCallback((o: Omit<ConfirmState, 'resolve'>) => new Promise<boolean>((resolve) => setConfirm({ ...o, resolve })), [])
  const close = (v: boolean) => {
    confirmState?.resolve(v)
    setConfirm(null)
  }
  return (
    <UIContext.Provider value={{ toast, confirm }}>
      {children}
      {createPortal(
        <div className="pointer-events-none fixed inset-x-0 top-[max(env(safe-area-inset-top),0.75rem)] z-[60] flex flex-col items-center gap-2 px-4">
          {toasts.map((t) => (
            <div key={t.id} role="status" className="animate-fade-up rounded-2xl bg-ink px-4 py-3 text-sm font-medium text-bg shadow-xl">
              {t.text}
            </div>
          ))}
        </div>,
        document.body,
      )}
      <Sheet open={!!confirmState} onClose={() => close(false)} title={confirmState?.title}>
        {confirmState?.text && <p className="mb-5 text-muted">{confirmState.text}</p>}
        <div className="flex gap-3 pb-2">
          <Button variant="secondary" block size="lg" onClick={() => close(false)}>
            Annuler
          </Button>
          <Button variant={confirmState?.danger ? 'danger' : 'primary'} block size="lg" onClick={() => close(true)}>
            {confirmState?.confirmLabel ?? 'Confirmer'}
          </Button>
        </div>
      </Sheet>
    </UIContext.Provider>
  )
}

export function useUI() {
  return useContext(UIContext)
}
