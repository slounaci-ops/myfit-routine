import { route } from '@/server/http'
import { readUpload, storeFile } from '@/server/files'
/** Images (logos, signature) reprises dans les documents. */
export const POST = route('sponsoring', async (req) => { const { name, buf } = await readUpload(req); return storeFile(name, buf, true) })
