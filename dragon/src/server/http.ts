import { NextResponse } from 'next/server'
import { ZodError } from 'zod'
import { HttpError, requireRole, type SessionUser } from './auth'
import type { Role } from '@/lib/constants'

type Ctx<P> = { params: Promise<P> }
/** Enveloppe commune : origine, rôle, erreurs lisibles. */
export function route<P = Record<string, string>>(min: Role | null, fn: (req: Request, a: { user: SessionUser; params: P }) => Promise<Response | unknown>) {
  return async (req: Request, ctx: Ctx<P>) => {
    try {
      if (req.method !== 'GET') {
        const origin = req.headers.get('origin')
        const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host')
        if (origin && new URL(origin).host !== host) throw new HttpError(403, 'Origine de la requête refusée.')
      }
      const user = min ? await requireRole(min) : (null as unknown as SessionUser)
      const out = await fn(req, { user, params: await ctx.params })
      return out instanceof Response ? out : NextResponse.json(out ?? { ok: true })
    } catch (e) { return failure(e) }
  }
}
export function failure(e: unknown) {
  if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status })
  if (e instanceof ZodError) return NextResponse.json({ error: `Saisie invalide : ${e.issues.map((i) => `${i.path.join('.') || 'champ'} — ${i.message}`).join(' ; ')}` }, { status: 400 })
  if (e instanceof SyntaxError) return NextResponse.json({ error: 'Requête illisible.' }, { status: 400 })
  console.error(e)
  return NextResponse.json({ error: 'Une erreur interne est survenue. Réessayez ; si le problème persiste, consultez le journal du serveur.' }, { status: 500 })
}
export const fileHeaders = (name: string, mime: string, inline = false) => ({
  'Content-Type': mime, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff',
  // Un fichier importé affiché directement ne doit jamais pouvoir exécuter de script.
  ...(mime === 'application/pdf' ? {} : { 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox" }),
  'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${name.normalize('NFD').replace(/[^\x20-\x7e]/g, '').replace(/["\\]/g, '')}"; filename*=UTF-8''${encodeURIComponent(name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16)}`)}`,
})
