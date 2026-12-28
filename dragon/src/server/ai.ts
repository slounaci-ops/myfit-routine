import Anthropic from '@anthropic-ai/sdk'
import { gte, sum } from 'drizzle-orm'
import { getDb } from './db'
import { aiUsage } from './schema'
import { HttpError } from './auth'
import { getApp } from './resources'

/** Tarifs indicatifs, en dollars par million de jetons (entrée, sortie). */
export const MODELS: Record<string, { label: string; in: number; out: number }> = {
  'claude-opus-5-6': { label: 'Claude Opus 5.6 — qualité maximale', in: 4, out: 20 },
  'claude-sonnet-5-6': { label: 'Claude Sonnet 5.6 — équilibré', in: 2, out: 10 },
  'claude-haiku-5-5': { label: 'Claude Haiku 5.5 — économique', in: 0.1, out: 0.5 },
}
const SEARCH_USD = 0.01
export const aiEnabled = () => !!process.env.ANTHROPIC_API_KEY
export const tavilyEnabled = () => !!process.env.TAVILY_API_KEY
let client: Anthropic | undefined
const api = () => (client ??= new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, maxRetries: 2, timeout: 280_000 }))

export async function monthlySpend() {
  const start = new Date(); start.setUTCDate(1); start.setUTCHours(0, 0, 0, 0)
  const [r] = await (await getDb()).select({ s: sum(aiUsage.costUsd) }).from(aiUsage).where(gte(aiUsage.createdAt, start))
  return Number(r?.s ?? 0)
}
type Beta = Anthropic.Beta.Messages.BetaMessage
type Params = { system: string; messages: Anthropic.Beta.Messages.BetaMessageParam[]; tools?: Anthropic.Beta.Messages.BetaToolUnion[]; schema?: Record<string, unknown>; effort?: 'low' | 'medium' | 'high'; action: string; user: string; maxTokens?: number }

export async function ask(p: Params): Promise<Beta> {
  if (!aiEnabled()) throw new HttpError(503, 'Aucune clé Anthropic n’est configurée : l’application fonctionne en mode démonstration.')
  const app = await getApp()
  if ((await monthlySpend()) >= app.aiMonthlyBudgetUsd) throw new HttpError(429, `Le plafond mensuel de ${app.aiMonthlyBudgetUsd} $ consacré à l’IA est atteint. Un administrateur peut le relever dans les paramètres.`)
  const model = MODELS[app.model] ? app.model : 'claude-opus-5-6'
  let res: Beta
  try {
    res = await api().beta.messages.stream({
      model, max_tokens: p.maxTokens ?? 32000, system: p.system, messages: p.messages, tools: p.tools,
      output_config: { effort: p.effort ?? 'medium', ...(p.schema ? { format: { type: 'json_schema' as const, schema: p.schema } } : {}) },
      // Si un filtre de sécurité refuse à tort la demande, l'API la relance sur un autre modèle (indisponible pour Haiku).
      ...(model.includes('haiku') ? {} : { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const }),
    }).finalMessage()
  } catch (e) { throw translate(e) }
  const usage = res.usage, searches = usage.server_tool_use?.web_search_requests ?? 0
  const input = usage.input_tokens + (usage.cache_creation_input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0)
  const costUsd = (input * MODELS[model].in + usage.output_tokens * MODELS[model].out) / 1e6 + searches * SEARCH_USD
  await (await getDb()).insert(aiUsage).values({ action: p.action, model: res.model, inputTokens: input, outputTokens: usage.output_tokens, searches, costUsd, userName: p.user })
  if (res.stop_reason === 'refusal') throw new HttpError(422, 'L’IA a décliné cette demande. Reformulez-la ou rédigez ce contenu manuellement.')
  if (res.stop_reason === 'max_tokens') throw new HttpError(502, 'La réponse de l’IA a été tronquée. Réessayez, ou générez une section à la fois.')
  if ((res.stop_reason as string) === 'schema_enforcement_failed') throw new HttpError(502, 'L’IA n’a pas respecté le format attendu. Réessayez.')
  return res
}
export const textOf = (m: Beta) => m.content.map((b) => (b.type === 'text' ? b.text : '')).join('').trim()
export async function askJson<T>(p: Params & { schema: Record<string, unknown> }): Promise<T> {
  const raw = textOf(await ask(p))
  try { return JSON.parse(raw) as T } catch { throw new HttpError(502, 'La réponse de l’IA est illisible. Réessayez.') }
}
function translate(e: unknown) {
  if (e instanceof HttpError) return e
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return new HttpError(502, 'La clé Anthropic est refusée. Vérifiez ANTHROPIC_API_KEY sur le serveur.')
  if (e instanceof Anthropic.RateLimitError) return new HttpError(429, 'La limite d’utilisation de l’API Anthropic est atteinte. Patientez une minute puis réessayez.')
  if (e instanceof Anthropic.BadRequestError) { console.error('Anthropic 400 :', e.message); return new HttpError(502, /credit/i.test(e.message) ? 'Le crédit du compte Anthropic est épuisé.' : 'L’API Anthropic a refusé la requête. Le détail figure dans le journal du serveur.') }
  if (e instanceof Anthropic.APIConnectionTimeoutError) return new HttpError(504, 'L’IA met trop de temps à répondre. Réessayez.')
  if (e instanceof Anthropic.APIConnectionError) return new HttpError(502, 'Connexion impossible à l’API Anthropic. Vérifiez l’accès réseau du serveur.')
  if (e instanceof Anthropic.APIError) { console.error('Anthropic :', e.status, e.message); return new HttpError(502, 'L’API Anthropic est momentanément indisponible. Réessayez dans quelques instants.') }
  return e
}
/** Schéma JSON strict : tous les champs obligatoires, aucun champ supplémentaire. */
export const obj = (properties: Record<string, unknown>) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false })
export const arr = (items: unknown) => ({ type: 'array', items })
export const str = { type: 'string' }
