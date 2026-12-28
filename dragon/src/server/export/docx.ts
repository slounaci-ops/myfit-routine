import { AlignmentType, BorderStyle, Document, Footer, Header, HeadingLevel, ImageRun, LevelFormat, Packer, PageNumber, Paragraph, ShadingType, Table, TableCell, TableRow, TextRun, VerticalAlign, WidthType } from 'docx'
import { parseBlocks, type Inline } from '@/lib/richtext'
import { SIGNED, type ExportDoc, type Img } from './model'
const OR = 'C79A2E', NOIR = '0D0D10', W = 9360
const runs = (c: Inline[], o: { color?: string; bold?: boolean } = {}) => c.flatMap((x) => x.text.split('\n').map((text, i) => new TextRun({ text, bold: x.bold || o.bold, color: o.color, break: i ? 1 : undefined })))
/** Dimensions lues dans l'en-tête PNG ou JPEG, pour ne pas déformer les logos. */
export function imageSize(b: Buffer): [number, number] {
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20)]
  for (let i = 2; i + 9 < b.length; ) { if (b[i] !== 0xff) { i++; continue } const m = b[i + 1]; if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + b.readUInt16BE(i + 2) }
  return [3, 1]
}
function pic(i: Img, h: number) {
  if (!i) return []
  const [w, hh] = imageSize(i.data), r = Math.min(h / (hh || 1), 200 / (w || 1))
  return [new ImageRun({ type: i.mime.includes('png') ? 'png' : 'jpg', data: i.data, transformation: { width: Math.max(1, Math.round(w * r)), height: Math.max(1, Math.round(hh * r)) } }), new TextRun('   ')]
}
const none = { style: BorderStyle.NONE, size: 0, color: 'auto' }, thin = { style: BorderStyle.SINGLE, size: 4, color: 'DEDBD3' }
const blocks = (src: string): (Paragraph | Table)[] => parseBlocks(src).flatMap((b): (Paragraph | Table)[] => {
  if (b.t === 'p') return [new Paragraph({ children: runs(b.c), spacing: { after: 140 } })]
  if (b.t === 'h') return [new Paragraph({ heading: HeadingLevel.HEADING_2, children: runs(b.c) })]
  if (b.t === 'ul') return b.items.map((i) => new Paragraph({ children: runs(i), numbering: { reference: 'puces', level: 0 }, spacing: { after: 70 } }))
  const n = Math.max(...b.rows.map((r) => r.length)), widths = n === 2 ? [3400, W - 3400] : Array(n).fill(Math.floor(W / n))
  return [new Table({
    width: { size: W, type: WidthType.DXA }, columnWidths: widths,
    rows: b.rows.map((r, i) => new TableRow({ tableHeader: i === 0, cantSplit: true, children: widths.map((w, j) => new TableCell({ width: { size: w, type: WidthType.DXA }, margins: { top: 80, bottom: 80, left: 120, right: 120 }, borders: { top: none, left: none, right: none, bottom: thin }, shading: i === 0 ? { type: ShadingType.CLEAR, fill: NOIR, color: 'auto' } : undefined, children: [new Paragraph({ children: runs(r[j] ?? [], i === 0 ? { color: 'FFFFFF', bold: true } : {}) })] })) })),
  }), new Paragraph({ spacing: { after: 80 } })]
})
export async function toDocx(d: ExportDoc) {
  const cover = d.sections.find((s) => s.kind === 'cover'), body = d.sections.filter((s) => s.kind !== 'cover'), many = body.length > 1, paged = d.type === 'dossier'
  const size = { width: 11906, height: 16838 }, margin = { top: 1273, bottom: 1273, left: 1273, right: 1273 }
  const light = (text: string, sz: number, color = 'FFFFFF', bold = false, before = 0) => new Paragraph({ spacing: { before }, children: [new TextRun({ text, size: sz, color, bold })] })
  const content: (Paragraph | Table)[] = []
  if (!cover && d.type !== 'lettre') content.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(d.subject || d.title)] }))
  body.forEach((s, i) => {
    if (many) content.push(new Paragraph({ heading: paged ? HeadingLevel.HEADING_1 : HeadingLevel.HEADING_2, pageBreakBefore: paged && i > 0 && s.key !== 'programme', children: [new TextRun(s.title)] }))
    content.push(...blocks(s.content))
  })
  if (SIGNED(d.type) && d.signature) content.push(new Paragraph({ spacing: { before: 200 }, children: pic(d.signature, 80) }))
  const doc = new Document({
    title: d.title, creator: d.organizer || d.eventName,
    styles: {
      default: { document: { run: { font: 'Calibri', size: 22, color: '1B1B1F' }, paragraph: { spacing: { line: 288, lineRule: 'auto' as const } } } },
      paragraphStyles: [
        { id: 'Heading1', name: 'heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { size: 40, bold: true, color: NOIR }, paragraph: { spacing: { before: 200, after: 200 }, keepNext: true, border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: OR, space: 6 } } } },
        { id: 'Heading2', name: 'heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { size: 26, bold: true, color: '7C5A10' }, paragraph: { spacing: { before: 240, after: 100 }, keepNext: true } }],
    },
    numbering: { config: [{ reference: 'puces', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 500, hanging: 280 } }, run: { color: OR } } }] }] },
    sections: [
      ...(cover ? [{
        properties: { page: { size, margin } },
        children: [new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: [W], rows: [new TableRow({ height: { value: 13400, rule: 'exact' as const }, children: [new TableCell({
          width: { size: W, type: WidthType.DXA }, verticalAlign: VerticalAlign.CENTER, shading: { type: ShadingType.CLEAR, fill: NOIR, color: 'auto' }, margins: { left: 700, right: 700, top: 700, bottom: 700 },
          children: [new Paragraph({ spacing: { after: 900 }, children: [...pic(d.logoEvent, 60), ...pic(d.logoOrg, 60), ...pic(d.logoPartner, 60)] }), light(d.eventName, 76, 'FFFFFF', true), light(cover.content.split('\n')[0], 32, 'D8B45A', true, 300), light(`${d.when} — ${d.place}`, 24, 'D9D6CF', false, 300), light('Proposition de partenariat préparée pour', 22, 'B9B5AC', false, 1600), light(d.partner, 44, 'FFFFFF', true),
            ...(d.unconfirmed ? [light('Document de travail. La venue de Lyoto Machida et les dates restent soumises à contractualisation.', 17, 'B9B5AC', false, 300)] : [])],
        })] })] })],
      }] : []),
      {
        properties: { page: { size, margin } },
        headers: { default: new Header({ children: [new Paragraph({ children: [new TextRun({ text: [d.eventName, d.partner].filter(Boolean).join('  —  '), size: 17, color: '5D5B57' })] })] }) },
        footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ children: [d.contactLine ? `${d.contactLine}    ` : '', PageNumber.CURRENT, ' / ', PageNumber.TOTAL_PAGES], size: 17, color: '5D5B57' })] })] }) },
        children: content,
      },
    ],
  })
  return Packer.toBuffer(doc)
}
