import { fileHeaders, route } from '@/server/http'
import { exportDocument } from '@/server/export'
export const maxDuration = 60
export const GET = route<{ id: string }>('lecture', async (req, { params }) => {
  const q = new URL(req.url).searchParams, f = await exportDocument(params.id, q.get('format') ?? 'pdf')
  return new Response(new Uint8Array(f.data), { headers: fileHeaders(f.name, f.mime, q.has('apercu')) })
})
