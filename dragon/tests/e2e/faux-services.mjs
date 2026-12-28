// Faux serveurs utilisés uniquement par les tests : aucune donnée réelle, aucun appel externe.
import http from 'node:http'
export const calls = []
const SITE = 'https://dojo-equipement.example/contact'
const PAGE = 'Dojo Équipement Test. 12 rue des Essais, 59000 Lille. Standard : 03 20 99 00 11. Email : contact@dojo-equipement.example. Responsable partenariats : Camille Testeur.'
function reply(b) {
  const sys = JSON.stringify(b.system ?? ''), last = JSON.stringify(b.messages.at(-1)), schema = b.output_config?.format?.schema
  if (b.tools?.some((t) => t.name === 'web_search')) return [
    { type: 'server_tool_use', id: 'srvtoolu_1', name: 'web_search', input: { query: 'x' } },
    { type: 'web_search_tool_result', tool_use_id: 'srvtoolu_1', content: [{ type: 'web_search_result', url: SITE, title: 'Contact — Dojo Équipement Test', encrypted_content: 'x', page_age: null }] },
    { type: 'server_tool_use', id: 'srvtoolu_2', name: 'web_fetch', input: { url: SITE } },
    { type: 'web_fetch_tool_result', tool_use_id: 'srvtoolu_2', content: { type: 'web_fetch_result', url: SITE, retrieved_at: null, content: { type: 'document', title: 'Contact', citations: null, source: { type: 'text', media_type: 'text/plain', data: PAGE } } } },
    { type: 'text', text: PAGE, citations: null }]
  if (schema?.properties?.facts) return [{ type: 'text', citations: null, text: JSON.stringify({
    ambiguous: false, candidates: [],
    facts: [{ field: 'phone', value: '03 20 99 00 11', source: 0, note: '' }, { field: 'email', value: 'contact@dojo-equipement.example', source: 0, note: '' }, { field: 'city', value: 'Lille', source: 0, note: '' },
      { field: 'contactPage', value: 'https://page-inventee.example', source: -1, note: '' }, { field: 'sponsoringDept', value: 'sponsoring-invente@dojo-equipement.example', source: 7, note: '' }],
    contacts: [{ firstName: 'Camille', lastName: 'Testeur', role: 'Responsable partenariats', email: 'camille.inventee@dojo-equipement.example', phone: '', linkedin: '', source: 0 }, { firstName: 'Fantôme', lastName: 'Inventé', role: 'Directeur', email: '', phone: '', linkedin: '', source: 0 }],
    analysis: { strategy: 'Présence locale.', whyInterested: 'Clientèle de pratiquants.', request: 'la fourniture de tatamis', partnershipType: 'nature', amount: 1500, amountReason: 'Estimation.', counterparts: 'Logo sur les affiches' } }) }]
  if (b.tools?.some((t) => t.name === 'finances')) {
    if (last.includes('tool_result')) return [{ type: 'text', text: 'Je vous propose cette recherche.', citations: null }]
    return [{ type: 'tool_use', id: 'toolu_1', name: 'proposer_recherche', input: { noms: ['Decathlon'] } }]
  }
  if (schema) { const fill = (s, k) => s.type === 'object' ? Object.fromEntries(Object.entries(s.properties).map(([p, x]) => [p, fill(x, p)])) : s.type === 'array' ? [fill(s.items, k)] : s.enum ? s.enum[0] : s.type === 'string' ? `Texte rédigé par le faux service. Montant de 987 654 €.` : s.type === 'boolean' ? false : 0
    return [{ type: 'text', citations: null, text: JSON.stringify(fill(schema)) }] }
  return [{ type: 'text', text: 'Réponse de test.', citations: null }]
}
const read = (q) => new Promise((r) => { let s = ''; q.on('data', (c) => (s += c)); q.on('end', () => r(s)) })
export function start(port) {
  const srv = http.createServer(async (q, s) => {
    const url = new URL(q.url, 'http://x')
    if (url.pathname === '/registre') {
      calls.push('registre'); s.setHeader('Content-Type', 'application/json')
      const all = [{ siren: '900000001', nom_complet: 'ENTREPRISE ESSAI', siege: { adresse: '1 RUE DU TEST 59000 LILLE', code_postal: '59000', libelle_commune: 'LILLE', activite_principale: '80.10Z' } }, { siren: '900000002', nom_complet: 'ENTREPRISE ESSAI', siege: { adresse: '9 AVENUE FICTIVE 69000 LYON', code_postal: '69000', libelle_commune: 'LYON', activite_principale: '46.49Z' } }]
      const t = url.searchParams.get('q'), r = !t ? all.slice(0, 1) : /^\d+$/.test(t) ? all.filter((c) => c.siren === t) : /essai/i.test(t) ? all : []
      return s.end(JSON.stringify({ results: r }))
    }
    const b = JSON.parse(await read(q)); calls.push({ path: url.pathname, body: b, key: !!q.headers['x-api-key'] })
    const content = reply(b); s.writeHead(200, { 'Content-Type': 'text/event-stream' })
    const ev = (type, d) => s.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...d })}\n\n`)
    ev('message_start', { message: { id: 'msg_1', type: 'message', role: 'assistant', model: b.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 100, output_tokens: 1 } } })
    content.forEach((c, index) => {
      const start = c.type === 'text' ? { ...c, text: '' } : c.input ? { ...c, input: {} } : c
      ev('content_block_start', { index, content_block: start })
      if (c.type === 'text') ev('content_block_delta', { index, delta: { type: 'text_delta', text: c.text } })
      if (c.input) ev('content_block_delta', { index, delta: { type: 'input_json_delta', partial_json: JSON.stringify(c.input) } })
      ev('content_block_stop', { index })
    })
    ev('message_delta', { delta: { stop_reason: content.at(-1).type === 'tool_use' ? 'tool_use' : 'end_turn', stop_sequence: null }, usage: { output_tokens: 50, server_tool_use: { web_search_requests: b.tools?.some((t) => t.name === 'web_search') ? 1 : 0, web_fetch_requests: 0 } } })
    ev('message_stop', {}); s.end()
  })
  return new Promise((r) => srv.listen(port, '127.0.0.1', () => r(srv)))
}
