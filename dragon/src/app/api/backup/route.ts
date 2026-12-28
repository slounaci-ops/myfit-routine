import { fileHeaders, route } from '@/server/http'
import { backup, restore } from '@/server/export/data'
import { today } from '@/lib/event'
export const maxDuration = 120
export const GET = route('admin', async () => new Response(JSON.stringify(await backup()), { headers: fileHeaders(`sauvegarde-dragon-${today()}.json`, 'application/json') }))
export const POST = route('admin', async (req) => restore(await req.json()))
