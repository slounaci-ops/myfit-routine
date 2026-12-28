import useSWR, { mutate } from 'swr'
export class ApiError extends Error { constructor(public status: number, message: string) { super(message) } }
export async function api<T = unknown>(url: string, method = 'GET', body?: unknown): Promise<T> {
  let r: Response
  const form = body instanceof FormData
  try { r = await fetch(url, { method, headers: body && !form ? { 'Content-Type': 'application/json' } : undefined, body: body === undefined ? undefined : form ? body : JSON.stringify(body) }) }
  catch { throw new ApiError(0, 'Connexion au serveur impossible. Vérifiez votre réseau puis réessayez.') }
  const data = await r.json().catch(() => null)
  if (r.status === 401 && !url.startsWith('/api/auth')) { location.href = '/connexion'; throw new ApiError(401, 'Votre session a expiré.') }
  if (!r.ok) throw new ApiError(r.status, data?.error ?? (r.status === 504 ? 'Le serveur a mis trop de temps à répondre. Réessayez.' : 'Le serveur a renvoyé une erreur. Réessayez.'))
  return data as T
}
export const useApi = <T,>(url: string | null) => useSWR<T, ApiError>(url, (u: string) => api<T>(u), { revalidateOnFocus: true, keepPreviousData: false })
/** Rafraîchit toutes les vues qui affichent des données de l'application. */
export const refresh = () => mutate((k) => typeof k === 'string' && k.startsWith('/api/'))
export async function download(url: string, init?: RequestInit) {
  const r = await fetch(url, init).catch(() => { throw new ApiError(0, 'Connexion au serveur impossible.') })
  if (!r.ok) throw new ApiError(r.status, (await r.json().catch(() => null))?.error ?? 'Téléchargement impossible.')
  const name = decodeURIComponent(r.headers.get('content-disposition')?.match(/filename\*=UTF-8''([^;]+)/)?.[1] ?? 'fichier')
  const a = document.createElement('a'); a.href = URL.createObjectURL(await r.blob()); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30_000)
}
