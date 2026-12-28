'use client'
import { useState } from 'react'
import { Button, Field, Input } from '@/components/ui'
import { api } from '@/lib/api'
export function LoginForm({ first, needsToken }: { first: boolean; needsToken: boolean }) {
  const [v, setV] = useState({ name: '', email: '', password: '', token: '' }), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const on = (k: keyof typeof v) => ({ value: v[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value }) })
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('')
    try { await api(first ? '/api/auth/setup' : '/api/auth/login', 'POST', first ? v : { email: v.email, password: v.password }); location.href = '/' } catch (x) { setErr((x as Error).message); setBusy(false) }
  }
  return <main className="grid min-h-dvh bg-[#0d0d10] lg:grid-cols-[1.15fr_1fr]">
    <div className="flex flex-col justify-end px-6 pt-14 pb-10 text-white sm:px-14 lg:pb-20"><div className="mb-6 h-1.5 w-16 bg-[#c79a2e]" /><h1 className="text-[clamp(46px,8vw,104px)] leading-[0.95]">The Dragon Experience</h1><p className="mt-5 max-w-[42ch] text-[18px] text-[#cfcfd6]">Recherche de partenaires, dossiers de sponsoring et suivi budgétaire de l’événement.</p></div>
    <div className="flex items-center bg-carte px-6 py-12 sm:px-14"><form onSubmit={submit} className="w-full max-w-md space-y-4">
      <h2 className="text-[30px]">{first ? 'Créer le compte administrateur' : 'Connexion'}</h2>
      {first && <p className="text-doux">Ce premier compte gérera les accès de votre équipe.</p>}
      {first && <Field label="Prénom et nom"><Input required autoComplete="name" {...on('name')} /></Field>}
      <Field label="Adresse email"><Input required type="email" autoComplete="username" {...on('email')} /></Field>
      <Field label="Mot de passe" hint={first ? '10 caractères au minimum.' : undefined}><Input required type="password" minLength={first ? 10 : undefined} autoComplete={first ? 'new-password' : 'current-password'} {...on('password')} /></Field>
      {first && needsToken && <Field label="Code d’installation" hint="Valeur de SETUP_TOKEN définie sur le serveur."><Input required type="password" autoComplete="off" {...on('token')} /></Field>}
      {err && <p role="alert" className="rounded-md bg-rouge-voile px-4 py-3">{err}</p>}
      <Button type="submit" kind="or" busy={busy} className="w-full">{first ? 'Créer le compte' : 'Se connecter'}</Button>
    </form></div></main>
}
