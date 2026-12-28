import { z } from 'zod'
import { route } from '@/server/http'
import { generateDocument } from '@/server/generate'
export const maxDuration = 300
export const POST = route('sponsoring', async (req, { user }) => generateDocument(z.object({ partnerId: z.string(), type: z.string(), tone: z.string().optional(), contactId: z.string().optional(), templateId: z.string().optional() }).parse(await req.json()), user))
