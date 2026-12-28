import { route } from '@/server/http'
import { readUpload } from '@/server/files'
import { parseImport } from '@/server/export/data'
export const POST = route('sponsoring', async (req) => { const { name, buf } = await readUpload(req); return parseImport(name, buf) })
