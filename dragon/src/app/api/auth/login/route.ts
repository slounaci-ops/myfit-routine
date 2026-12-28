import { z } from 'zod'
import { route } from '@/server/http'
import { login } from '@/server/auth'
export const POST = route(null, async (req) => {
  const b = z.object({ email: z.string().max(200), password: z.string().max(200) }).parse(await req.json())
  await login(b.email, b.password)
})
