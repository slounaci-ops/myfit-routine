/** Mise en forme légère commune à l'éditeur, au PDF, au Word, au HTML et au texte. */
export type Inline = { text: string; bold?: boolean }
export type Block = { t: 'p'; c: Inline[] } | { t: 'h'; c: Inline[] } | { t: 'ul'; items: Inline[][] } | { t: 'table'; rows: Inline[][][] }
export function parseInline(s: string): Inline[] {
  return s.split(/(\*\*[^*]+\*\*)/).filter(Boolean).map((x) => (x.startsWith('**') && x.endsWith('**') && x.length > 4 ? { text: x.slice(2, -2), bold: true } : { text: x }))
}
export function parseBlocks(src: string): Block[] {
  const out: Block[] = []; let para: string[] = []
  const flush = () => { if (para.length) { out.push({ t: 'p', c: parseInline(para.join('\n')) }); para = [] } }
  for (const raw of src.replace(/\r/g, '').split('\n')) {
    const l = raw.trim()
    if (!l) { flush(); continue }
    const last = out[out.length - 1]
    if (/^#{1,6}\s/.test(l)) { flush(); out.push({ t: 'h', c: parseInline(l.replace(/^#+\s*/, '')) }) }
    else if (/^[-•*]\s+/.test(l)) {
      const open = !para.length && last?.t === 'ul'; flush()
      const item = parseInline(l.replace(/^[-•*]\s+/, ''))
      if (open) last.items.push(item); else out.push({ t: 'ul', items: [item] })
    } else if (l.startsWith('|') && l.endsWith('|') && l.length > 1) {
      const open = !para.length && last?.t === 'table'; flush()
      if (/^\|[\s:|-]+\|$/.test(l)) continue
      const row = l.slice(1, -1).split('|').map((c) => parseInline(c.trim()))
      if (open) last.rows.push(row); else out.push({ t: 'table', rows: [row] })
    } else para.push(l)
  }
  flush()
  return out
}
const flat = (c: Inline[]) => c.map((x) => x.text).join('')
export function toPlain(src: string) {
  return parseBlocks(src).map((b) => b.t === 'ul' ? b.items.map((i) => `• ${flat(i)}`).join('\n') : b.t === 'table' ? b.rows.map((r) => r.map(flat).join(' : ')).join('\n') : flat(b.c)).join('\n\n')
}
