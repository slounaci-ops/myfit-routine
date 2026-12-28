import JSZip from 'jszip'
import { z } from 'zod'
import { fileHeaders, route } from '@/server/http'
import { exportDocument } from '@/server/export'
export const maxDuration = 300
export const POST = route('lecture', async (req) => {
  const b = z.object({ ids: z.array(z.string()).min(1).max(100), formats: z.array(z.enum(['pdf', 'docx', 'html', 'txt'])).min(1).max(4) }).parse(await req.json())
  const zip = new JSZip(), used = new Set<string>()
  for (const id of b.ids) for (const format of b.formats) {
    const f = await exportDocument(id, format)
    let name = f.name
    for (let i = 2; used.has(name); i++) name = f.name.replace(/(\.\w+)$/, ` (${i})$1`)
    used.add(name); zip.file(name, f.data)
  }
  return new Response(new Uint8Array(await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' })), { headers: fileHeaders('dossiers-sponsoring.zip', 'application/zip') })
})
