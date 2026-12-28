import { z } from 'zod'
import { route } from '@/server/http'
import { commitImport } from '@/server/export/data'
import { CATEGORIES } from '@/lib/constants'
export const maxDuration = 120
export const POST = route('sponsoring', async (req) => { const b = z.object({ rows: z.array(z.record(z.string(), z.string())).min(1).max(5000), category: z.enum(CATEGORIES.map((c) => c[0]) as [string]), skipDuplicates: z.boolean() }).parse(await req.json()); return commitImport(b.rows, b) })
