import path from 'node:path'
import { Document, Font, Image, Page, StyleSheet, Text, View, renderToBuffer } from '@react-pdf/renderer'
import { parseBlocks, type Inline } from '@/lib/richtext'
import { SIGNED, type ExportDoc, type Img } from './model'

const font = (f: string, w: number) => path.join(process.cwd(), 'node_modules/@fontsource', f, 'files', `${f}-latin-${w}-normal.woff`)
let ready = false
function fonts() {
  if (ready) return
  Font.register({ family: 'Barlow', fonts: [{ src: font('barlow', 400), fontWeight: 400 }, { src: font('barlow', 600), fontWeight: 600 }] })
  Font.register({ family: 'BarlowC', fonts: [{ src: font('barlow-condensed', 600), fontWeight: 600 }, { src: font('barlow-condensed', 700), fontWeight: 700 }] })
  Font.registerHyphenationCallback((w) => [w]); ready = true
}
const OR = '#C79A2E', NOIR = '#0D0D10', ENCRE = '#1B1B1F', GRIS = '#5D5B57', FILET = '#DEDBD3'
const s = StyleSheet.create({
  page: { fontFamily: 'Barlow', fontSize: 10.5, color: ENCRE, paddingTop: 74, paddingBottom: 64, paddingHorizontal: 56 },
  head: { position: 'absolute', top: 30, left: 56, right: 56, flexDirection: 'row', justifyContent: 'space-between', fontSize: 8.5, color: GRIS, borderBottomWidth: 0.7, borderBottomColor: FILET, paddingBottom: 7 },
  foot: { position: 'absolute', bottom: 28, left: 56, right: 56, fontSize: 8.5, color: GRIS },
  h2: { fontFamily: 'BarlowC', fontWeight: 700, fontSize: 25, lineHeight: 1.12, marginBottom: 14 }, bar: { width: 44, height: 3.5, backgroundColor: OR, marginBottom: 12 },
  h3: { fontFamily: 'BarlowC', fontWeight: 600, fontSize: 14, lineHeight: 1.2, color: '#7C5A10', marginTop: 10, marginBottom: 5 },
  p: { marginBottom: 8, lineHeight: 1.25 }, li: { flexDirection: 'row', marginBottom: 4 }, dot: { width: 5, height: 5, backgroundColor: OR, marginTop: 5.5, marginRight: 9 },
  table: { marginVertical: 8, borderTopWidth: 1.2, borderTopColor: NOIR }, tr: { flexDirection: 'row', borderBottomWidth: 0.7, borderBottomColor: FILET }, th: { backgroundColor: NOIR, color: '#FFFFFF', fontWeight: 600 }, td: { flex: 1, lineHeight: 1.2, paddingVertical: 6, paddingHorizontal: 9 },
  cover: { backgroundColor: NOIR, color: '#FFFFFF', fontFamily: 'Barlow', padding: 56, justifyContent: 'space-between' },
})
// Les polices embarquées ne couvrent pas les espaces fines ni quelques symboles.
const safe = (t: string) => t.replace(/[\u202f\u2009]/g, '\u00a0').replace(/\u2011/g, '-').replace(/[→]/g, '>')
const Inl = ({ c }: { c: Inline[] }) => <>{c.map((x, i) => <Text key={i} style={x.bold ? { fontWeight: 600 } : {}}>{safe(x.text)}</Text>)}</>
const Pic = ({ i, h, plate }: { i: Img; h: number; plate?: boolean }) => (i ? <View style={plate ? { backgroundColor: '#FFFFFF', padding: 7, borderRadius: 3, marginRight: 14 } : {}}><Image src={{ data: i.data, format: i.mime.includes('png') ? 'png' : 'jpg' }} style={{ height: h, maxWidth: 170, objectFit: 'contain' }} /></View> : null)

function Blocks({ src, big, size }: { src: string; big?: boolean; size: number }) {
  return <>{parseBlocks(src).map((b, i) => {
    if (b.t === 'p') return <Text key={i} style={big ? [s.p, { marginBottom: 11 }] : s.p}><Inl c={b.c} /></Text>
    if (b.t === 'h') return <Text key={i} style={big ? [s.h3, { fontSize: size * 1.36, marginTop: size * 1.2, marginBottom: 7 }] : s.h3} minPresenceAhead={40}><Inl c={b.c} /></Text>
    if (b.t === 'ul') return <View key={i} style={{ marginBottom: 6 }}>{b.items.map((it, k) => <View key={k} style={big ? [s.li, { marginBottom: 7 }] : s.li} wrap={false}><View style={big ? [s.dot, { marginTop: 5.5 }] : s.dot} /><Text style={{ flex: 1, lineHeight: 1.22 }}><Inl c={it} /></Text></View>)}</View>
    return <View key={i} style={s.table}>{b.rows.map((r, k) => <View key={k} style={[s.tr, k === 0 ? s.th : {}]} wrap={false}>{r.map((c, j) => <Text key={j} style={[s.td, big ? { paddingVertical: size * 0.68 } : {}, r.length === 2 && j === 1 ? { flex: 1.7 } : {}]}><Inl c={c} /></Text>)}</View>)}</View>
  })}</>
}
/** Sections réunies sur une même page pour garder un dossier de 8 à 12 pages. */
const JOIN = ['programme']
// L'interligne se règle sur chaque bloc, jamais sur la page : react-pdf le remultiplie à chaque calcul du numéro de page.
export async function toPdf(d: ExportDoc) {
  if (d.type !== 'dossier') return render(d, 10.5)
  // La plus grande taille de texte qui garde chaque section sur sa page ; à défaut, la plus compacte.
  const ideal = d.sections.filter((x) => !JOIN.includes(x.key)).length
  let out = await render(d, 12.5)
  for (const size of [11.7, 11, 10.5]) { if ((out.toString('latin1').match(/\/Type \/Page\b(?!s)/g) ?? []).length <= ideal) break; out = await render(d, size) }
  return out
}
async function render(d: ExportDoc, size: number) {
  fonts()
  const cover = d.sections.find((x) => x.kind === 'cover'), body = d.sections.filter((x) => x.kind !== 'cover'), many = body.length > 1, paged = d.type === 'dossier'
  return renderToBuffer(
    <Document title={d.title} author={d.organizer || d.eventName} language="fr">
      {cover && <Page size="A4" style={s.cover}>
        <View style={{ flexDirection: 'row', minHeight: 56 }}><Pic i={d.logoEvent} h={44} plate /><Pic i={d.logoOrg} h={44} plate /><Pic i={d.logoPartner} h={44} plate /></View>
        <View>
          <View style={{ width: 64, height: 5, backgroundColor: OR, marginBottom: 24 }} />
          <Text style={{ fontFamily: 'BarlowC', fontWeight: 700, fontSize: 52, lineHeight: 1.02 }}>{safe(d.eventName)}</Text>
          <Text style={{ fontFamily: 'BarlowC', fontWeight: 600, fontSize: 22, lineHeight: 1.25, color: '#D8B45A', marginTop: 18 }}>{safe(cover.content.split('\n')[0])}</Text>
          <Text style={{ marginTop: 26, fontSize: 12, color: '#D9D6CF' }}>{safe(`${d.when} — ${d.place}`)}</Text>
        </View>
        <View style={{ borderTopWidth: 0.8, borderTopColor: '#4A4740', paddingTop: 16 }}>
          <Text style={{ fontSize: 11, color: '#B9B5AC' }}>Proposition de partenariat préparée pour</Text>
          <Text style={{ fontFamily: 'BarlowC', fontWeight: 700, fontSize: 30, lineHeight: 1.2 }}>{safe(d.partner)}</Text>
          {d.unconfirmed && <Text style={{ fontSize: 8.5, color: '#B9B5AC', marginTop: 10 }}>Document de travail. La venue de Lyoto Machida et les dates restent soumises à contractualisation.</Text>}
        </View>
      </Page>}
      <Page size="A4" style={paged ? [s.page, { fontSize: size }] : s.page}>
        <View style={s.head} fixed><Text>{safe(d.eventName)}</Text><Text>{safe(d.partner)}</Text></View>
        {!cover && !many && d.type !== 'lettre' && <><View style={s.bar} /><Text style={s.h2}>{safe(d.subject || d.title)}</Text></>}
        {!cover && many && <Text style={[s.h2, { marginBottom: 18 }]}>{safe(d.title)}</Text>}
        {body.map((x, i) => <View key={x.key} break={paged && i > 0 && !JOIN.includes(x.key)} style={many ? { marginBottom: 14 } : {}}>
          {many && <View minPresenceAhead={60}>{paged && <View style={s.bar} />}<Text style={paged ? [s.h2, { fontSize: 31, marginBottom: 18 }] : [s.h3, { fontSize: 15 }]}>{safe(x.title)}</Text></View>}
          <Blocks src={x.content} big={paged} size={size} />
        </View>)}
        {SIGNED(d.type) && d.signature && <View style={{ marginTop: 10 }} wrap={false}><Pic i={d.signature} h={64} /></View>}
        <Text style={[s.foot, { right: 120 }]} fixed>{safe(d.contactLine) || ' '}</Text><Text style={[s.foot, { left: 440, textAlign: 'right' }]} fixed render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
      </Page>
    </Document>,
  )
}
