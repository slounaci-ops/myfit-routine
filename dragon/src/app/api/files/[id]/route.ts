import { fileHeaders, route } from '@/server/http'
import { getFile } from '@/server/files'
export const GET = route<{ id: string }>('lecture', async (req, { params }) => {
  const f = await getFile(params.id)
  const inline = !new URL(req.url).searchParams.has('telecharger') && /pdf|png|jpeg|webp/.test(f.mime)
  return new Response(new Uint8Array(Buffer.from(f.data, 'base64')), { headers: fileHeaders(f.name, f.mime, inline) })
})
