import { fileHeaders, route } from '@/server/http'
import { exportCsv, exportXlsx } from '@/server/export/data'
import { today } from '@/lib/event'
export const GET = route('collaborateur', async (req) => {
  const csv = new URL(req.url).searchParams.get('format') === 'csv'
  return new Response(new Uint8Array(csv ? await exportCsv() : await exportXlsx()), { headers: fileHeaders(`sponsoring-dragon-${today()}.${csv ? 'csv' : 'xlsx'}`, csv ? 'text/csv; charset=utf-8' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') })
})
