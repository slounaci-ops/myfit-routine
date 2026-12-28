import { z } from 'zod'
import { route } from '@/server/http'
import { research } from '@/server/research'
export const maxDuration = 300
export const POST = route('sponsoring', async (req, { user }) => research(z.object({ name: z.string().max(200), partnerId: z.string().optional(), siren: z.string().regex(/^\d{9}$/).optional(), hint: z.string().max(300).optional(), force: z.boolean().optional() }).parse(await req.json()), user))
