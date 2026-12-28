import { z } from 'zod'
import { route } from '@/server/http'
import { assistant } from '@/server/assistant'
export const maxDuration = 300
export const POST = route('lecture', async (req, { user }) => assistant(z.object({ messages: z.array(z.object({ role: z.enum(['user', 'assistant']), text: z.string().max(8000) })).min(1).max(40) }).parse(await req.json()).messages, user))
