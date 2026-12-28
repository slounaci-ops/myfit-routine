import { parseBlocks, type Inline } from '@/lib/richtext'
const I = ({ c }: { c: Inline[] }) => <>{c.map((x, i) => (x.bold ? <strong key={i}>{x.text}</strong> : <span key={i}>{x.text}</span>))}</>
export function Rich({ src }: { src: string }) {
  return <div className="feuille">{parseBlocks(src).map((b, i) => b.t === 'p' ? <p key={i}><I c={b.c} /></p> : b.t === 'h' ? <h3 key={i}><I c={b.c} /></h3> : b.t === 'ul' ? <ul key={i}>{b.items.map((x, k) => <li key={k}><I c={x} /></li>)}</ul>
    : <table key={i}><tbody>{b.rows.map((r, k) => <tr key={k}>{r.map((c, j) => (k === 0 ? <th key={j}><I c={c} /></th> : <td key={j}><I c={c} /></td>))}</tr>)}</tbody></table>)}</div>
}
