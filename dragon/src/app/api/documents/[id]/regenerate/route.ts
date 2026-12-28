import { z } from 'zod'
import { route } from '@/server/http'
import { regenerateSection } from '@/server/generate'
export const maxDuration = 300
export const POST = route<{ id: string }>('sponsoring', async (req, { params, user }) => {
  const b = z.object({ key: z.string().max(60), instruction: z.string().max(1000).default('') }).parse(await req.json())
  return regenerateSection(params.id, b.key, b.instruction, user)
})
