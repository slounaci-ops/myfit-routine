import { z } from 'zod'
import { route } from '@/server/http'
import { findLeads } from '@/server/research'
export const maxDuration = 300
export const POST = route('sponsoring', async (req, { user }) => { const b = z.object({ query: z.string().max(300), count: z.number().int().min(1).max(20).default(10) }).parse(await req.json()); return findLeads(b.query, b.count, user) })
