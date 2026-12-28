import { parseBlocks, type Inline } from '@/lib/richtext'
import { SIGNED, type ExportDoc, type Img } from './model'
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const inl = (c: Inline[]) => c.map((x) => (x.bold ? `<strong>${esc(x.text)}</strong>` : esc(x.text))).join('').replace(/\n/g, '<br>')
const src = (i: Img) => (i ? `data:${i.mime};base64,${i.data.toString('base64')}` : '')
export const blocksHtml = (s: string) => parseBlocks(s).map((b) => b.t === 'p' ? `<p>${inl(b.c)}</p>` : b.t === 'h' ? `<h3>${inl(b.c)}</h3>` : b.t === 'ul' ? `<ul>${b.items.map((i) => `<li>${inl(i)}</li>`).join('')}</ul>`
  : `<table>${b.rows.map((r, i) => `<tr>${r.map((c) => (i === 0 ? `<th>${inl(c)}</th>` : `<td>${inl(c)}</td>`)).join('')}</tr>`).join('')}</table>`).join('\n')
export function toHtml(d: ExportDoc) {
  const cover = d.sections.find((s) => s.kind === 'cover'), body = d.sections.filter((s) => s.kind !== 'cover')
  const logos = [d.logoEvent, d.logoOrg, d.logoPartner].filter(Boolean).map((l) => `<img src="${src(l)}" alt="">`).join('')
  return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(d.title)}</title>
<style>
body{margin:0;background:#fff;color:#1b1b1f;font:16px/1.6 Barlow,"Segoe UI",Arial,sans-serif}
main{max-width:760px;margin:0 auto;padding:40px 24px}
.cover{background:#0d0d10;color:#fff;padding:72px 24px;border-bottom:6px solid #c79a2e}.cover>div{max-width:760px;margin:0 auto}
.cover h1{font-size:44px;line-height:1.08;margin:16px 0;text-wrap:balance}.cover p{color:#d9d6cf}.for{color:#d8b45a;font-weight:600}
h2{font-size:27px;line-height:1.2;margin:52px 0 14px;padding-top:20px;border-top:2px solid #c79a2e}h3{font-size:18px;margin:26px 0 8px;color:#7c5a10}
table{width:100%;border-collapse:collapse;margin:16px 0}th,td{text-align:left;padding:9px 12px;border-bottom:1px solid #dedbd3;vertical-align:top}th{background:#16161a;color:#fff;font-weight:600}
.logos{display:flex;gap:24px;margin-bottom:32px}.logos img{height:56px;background:#fff;padding:6px;border-radius:4px}.sign img{max-height:90px}footer{margin-top:56px;padding-top:16px;border-top:1px solid #dedbd3;color:#5d5b57;font-size:14px}
@media print{h2{break-after:avoid}table,li{break-inside:avoid}}
</style></head><body>
${cover ? `<header class="cover"><div>${logos ? `<div class="logos">${logos}</div>` : ''}<div class="for">Préparé pour ${esc(d.partner)}</div><h1>${esc(d.eventName)}</h1>${blocksHtml(cover.content)}</div></header>` : ''}
<main>${cover ? '' : `<h1>${esc(d.subject || d.title)}</h1>`}
${body.map((s) => `<section>${body.length > 1 ? `<h2>${esc(s.title)}</h2>` : ''}${blocksHtml(s.content)}</section>`).join('\n')}
${SIGNED(d.type) && d.signature ? `<div class="sign"><img src="${src(d.signature)}" alt="Signature"></div>` : ''}
<footer>${esc(d.contactLine || d.eventName)}</footer></main></body></html>`
}
