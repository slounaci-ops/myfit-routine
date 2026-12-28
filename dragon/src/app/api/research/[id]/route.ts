import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { route } from '@/server/http'
import { applyResearch } from '@/server/research'
import { getDb } from '@/server/db'
import { researches } from '@/server/schema'
export const POST = route<{ id: string }>('sponsoring', async (req, { params, user }) => applyResearch(params.id, z.object({ fields: z.array(z.string()), contacts: z.array(z.number().int().min(0)), analysis: z.array(z.string()), category: z.string().optional(), force: z.boolean().optional() }).parse(await req.json()), user))
export const DELETE = route<{ id: string }>('sponsoring', async (_r, { params }) => { await (await getDb()).update(researches).set({ status: 'rejetee' }).where(eq(researches.id, params.id)) })
