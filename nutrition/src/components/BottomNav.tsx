import { BookOpen, ChartLine, ChefHat, NotebookPen, UserRound } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { cx } from './ui'

const TABS = [
  { to: '/', label: 'Aujourd’hui', icon: NotebookPen, end: true },
  { to: '/menus', label: 'Menus', icon: ChefHat },
  { to: '/aliments', label: 'Aliments', icon: BookOpen },
  { to: '/progres', label: 'Progrès', icon: ChartLine },
  { to: '/profil', label: 'Profil', icon: UserRound },
]

export function BottomNav() {
  return (
    <nav aria-label="Navigation principale" className="fixed inset-x-0 bottom-0 z-30 border-t border-line/70 bg-surface/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl">
      <ul className="mx-auto flex max-w-lg items-stretch justify-around px-1">
        {TABS.map(({ to, label, icon: Icon, end }) => (
          <li key={to} className="flex-1">
            <NavLink to={to} end={end} className={({ isActive }) => cx('flex flex-col items-center gap-1 pt-2.5 pb-2 text-[10.5px] font-semibold tracking-tight transition', isActive ? 'text-sage-strong' : 'text-muted')}>
              {({ isActive }) => (
                <>
                  <span className={cx('flex h-8 w-14 items-center justify-center rounded-full transition-all', isActive && 'bg-sage-soft')}>
                    <Icon size={21} strokeWidth={isActive ? 2.3 : 1.8} />
                  </span>
                  {label}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
