import { route } from '@/server/http'
import { loadFinance } from '@/server/resources'
export const GET = route('lecture', () => loadFinance())
