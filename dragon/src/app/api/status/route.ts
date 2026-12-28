import { route } from '@/server/http'
import { MODELS, aiEnabled, monthlySpend, tavilyEnabled } from '@/server/ai'
import { usesEmbeddedDb } from '@/server/db'
import { getApp } from '@/server/resources'
import { MAX_MB } from '@/server/files'
export const GET = route('lecture', async (_r, { user }) => ({
  user, ai: aiEnabled(), search: aiEnabled() ? (tavilyEnabled() ? 'Tavily' : 'Recherche web de Claude') : 'Annuaire public des entreprises', embeddedDb: usesEmbeddedDb(), spend: await monthlySpend(), budget: (await getApp()).aiMonthlyBudgetUsd, maxUploadMb: MAX_MB,
  models: Object.entries(MODELS).map(([id, m]) => [id, m.label]),
}))
