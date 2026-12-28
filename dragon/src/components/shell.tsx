'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { SWRConfig } from 'swr'
import { BookOpen, CalendarDays, Coins, FileText, Gauge, Handshake, KanbanSquare, ListChecks, LogOut, Menu, MessageSquareText, Moon, Search, Settings, Sun, Tags, Ticket, X } from 'lucide-react'
import { Button, UiProvider } from './ui'
import { Assistant } from './assistant'
import { BulkProvider } from './bulk'
import { api, useApi } from '@/lib/api'
import { ROLES, hasRole, label, type Role } from '@/lib/constants'
import type { Status } from '@/lib/client-types'

const NAV = [
  ['/', 'Tableau de bord', Gauge], ['/evenement', 'Informations de l’événement', Ticket], ['/partenaires', 'Partenaires et prospects', Handshake], ['/recherche', 'Recherche intelligente', Search],
  ['/generateur', 'Documents et publipostage', FileText], ['/pipeline', 'Pipeline de prospection', KanbanSquare], ['/checklist', 'Checklist', ListChecks], ['/budget', 'Budget et rentabilité', Coins],
  ['/calendrier', 'Calendrier et relances', CalendarDays], ['/bibliotheque', 'Bibliothèque', BookOpen], ['/offres', 'Offres de sponsoring', Tags], ['/parametres', 'Paramètres', Settings],
] as const
type Me = Status['user']
const MeCtx = createContext<Me>(null!)
export const useMe = () => { const user = useContext(MeCtx); return { user, can: (r: Role) => hasRole(user.role, r) } }
const Logo = () => <Link href="/" className="flex items-center gap-3 text-white"><svg viewBox="0 0 64 64" className="size-10 shrink-0" aria-hidden><path d="M19 2h26l17 17v26L45 62H19L2 45V19z" fill="none" stroke="#c79a2e" strokeWidth="3" /><path d="M18 18h12c9 0 15 5.500 15 14s-6 14-15 14H18l6-7h6c4.500 0 7-2.700 7-7s-2.500-7-7-7h-6z" fill="#c79a2e" /></svg><span className="font-titre text-[19px] leading-[1.05] font-bold">The Dragon<br />Experience</span></Link>

export function Shell({ user, children }: { user: Me; children: ReactNode }) {
  const path = usePathname(), router = useRouter(), [open, setOpen] = useState(false), [chat, setChat] = useState(false), [dark, setDark] = useState(false)
  useEffect(() => { setDark(document.documentElement.dataset.theme === 'dark') }, [])
  useEffect(() => { setOpen(false); const n = NAV.find(([h]) => h !== '/' && path.startsWith(h)); document.title = `${path === '/' ? 'Tableau de bord' : n?.[1] ?? 'Document'} — Dragon Sponsoring` }, [path])
  const theme = () => { const t = dark ? 'light' : 'dark'; document.documentElement.dataset.theme = t; localStorage.setItem('theme', t); setDark(!dark) }
  const nav = <nav aria-label="Menu principal" className="flex-1 overflow-y-auto px-3 py-2">{NAV.map(([href, l, I]) => { const on = href === '/' ? path === '/' : path.startsWith(href) || (href === '/generateur' && path.startsWith('/documents')); return <Link key={href} href={href} aria-current={on ? 'page' : undefined} className={`mb-0.5 flex items-center gap-3 rounded-md px-3 py-2.5 leading-tight ${on ? 'bg-[#c79a2e] font-semibold text-[#0d0d10]' : 'text-[#cfcfd6] hover:bg-white/10 hover:text-white'}`}><I size={19} className="shrink-0" />{l}</Link> })}</nav>
  const foot = <div className="border-t border-white/15 p-4 text-white"><div className="font-semibold">{user.name}</div><div className="text-[14px] text-[#b4b4bd]">{label(ROLES, user.role)}</div><button className="mt-3 flex items-center gap-2 text-[#cfcfd6] hover:text-white" onClick={async () => { await api('/api/auth/logout', 'POST'); router.push('/connexion'); router.refresh() }}><LogOut size={17} />Se déconnecter</button></div>
  return <SWRConfig value={{ shouldRetryOnError: false }}><UiProvider><MeCtx.Provider value={user}><BulkProvider>
    <a href="#contenu" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-or focus:px-4 focus:py-2 focus:text-[#0d0d10]">Aller au contenu</a>
    <aside className="fixed inset-y-0 left-0 z-20 hidden w-[268px] flex-col bg-[#0d0d10] lg:flex dark:border-r dark:border-filet"><div className="px-5 pt-5 pb-3"><Logo /></div>{nav}{foot}</aside>
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-2 bg-[#0d0d10] px-3 text-white lg:hidden"><button aria-label="Ouvrir le menu" aria-expanded={open} className="grid size-11 place-items-center" onClick={() => setOpen(true)}><Menu /></button><Logo /><button aria-label="Ouvrir l’assistant" className="grid size-11 place-items-center" onClick={() => setChat(true)}><MessageSquareText /></button></header>
    {open && <div className="fixed inset-0 z-40 lg:hidden"><button aria-label="Fermer le menu" className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} /><div className="relative flex h-full w-[290px] max-w-[86vw] flex-col bg-[#0d0d10]"><div className="flex items-center justify-between px-5 pt-5 pb-3"><Logo /><button aria-label="Fermer" className="grid size-10 place-items-center text-white" onClick={() => setOpen(false)}><X /></button></div>{nav}{foot}</div></div>}
    <div className="lg:pl-[268px]"><DemoBar /><div className="mx-auto max-w-[1380px] px-4 pt-6 pb-24 sm:px-7">
      <div className="mb-3 flex justify-end gap-2"><Button kind="nu" small onClick={theme} icon={dark ? <Sun size={17} /> : <Moon size={17} />}>{dark ? 'Mode clair' : 'Mode sombre'}</Button><Button small className="max-lg:hidden" onClick={() => setChat(true)} icon={<MessageSquareText size={17} />}>Assistant</Button></div>
      <main id="contenu" tabIndex={-1} className="outline-none">{children}</main></div></div>
    {chat && <Assistant onClose={() => setChat(false)} />}
  </BulkProvider></MeCtx.Provider></UiProvider></SWRConfig>
}
function DemoBar() {
  const { data } = useApi<Status>('/api/status')
  if (!data || data.ai) return null
  return <div className="border-b border-filet bg-or-voile px-4 py-2 text-[14px] sm:px-7"><strong className="text-or-texte">Mode démonstration.</strong> Aucune clé d’IA n’est configurée : les textes proviennent de modèles à relire et la recherche se limite à l’annuaire public des entreprises.</div>
}
