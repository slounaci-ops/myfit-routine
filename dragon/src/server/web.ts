import https from 'node:https'
import http from 'node:http'
import dns from 'node:dns'
import { BlockList, isIP } from 'node:net'

const blocked = new BlockList()
for (const [a, n] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 3]] as const) blocked.addSubnet(a, n)
for (const [a, n] of [['::', 128], ['::1', 128], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8], ['64:ff9b::', 96], ['2002::', 16]] as const) blocked.addSubnet(a, n, 'ipv6')
export function isPrivateIp(ip: string): boolean {
  const mapped = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i)
  if (mapped) return isPrivateIp(mapped[1])
  if (/^::ffff:/i.test(ip)) return true
  return blocked.check(ip, isIP(ip) === 6 ? 'ipv6' : 'ipv4')
}
/** Résolution contrôlée au moment de la connexion : interdit les adresses internes. */
const lookup: typeof dns.lookup = ((host: string, opts: dns.LookupAllOptions, cb: (e: Error | null, a?: unknown, f?: number) => void) => {
  dns.lookup(host, { ...opts, all: true }, (e, list) => {
    if (e) return cb(e)
    if (!list.length || list.some((a) => isPrivateIp(a.address))) return cb(new Error('adresse interne refusée'))
    if (opts.all) cb(null, list); else cb(null, list[0].address, list[0].family)
  })
}) as never

/** Lit une page publique. Renvoie null si elle est inaccessible, trop lourde ou non textuelle. */
export async function fetchPage(url: string, hops = 3): Promise<string | null> {
  let u: URL
  try { u = new URL(url) } catch { return null }
  if (!/^https?:$/.test(u.protocol) || (u.port && !['80', '443'].includes(u.port)) || u.username) return null
  const bare = u.hostname.replace(/^\[|\]$/g, '')
  if (isIP(bare) && isPrivateIp(bare)) return null
  const r = await new Promise<{ next?: string; body?: string } | null>((done) => {
    const timer = setTimeout(() => { req.destroy(); done(null) }, 9000)
    const end = (v: { next?: string; body?: string } | null) => { clearTimeout(timer); done(v) }
    const req = (u.protocol === 'https:' ? https : http).get(u, { lookup, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; VerificationSources/1.0)', Accept: 'text/html,text/plain', 'Accept-Encoding': 'identity', 'Accept-Language': 'fr' } }, (res) => {
      const st = res.statusCode ?? 0
      if (st >= 300 && st < 400 && res.headers.location) { res.resume(); return end({ next: new URL(res.headers.location, u).href }) }
      if (st !== 200 || !/text\/|json|xhtml/.test(res.headers['content-type'] ?? '')) { res.resume(); return end(null) }
      const parts: Buffer[] = []; let n = 0
      res.on('data', (c: Buffer) => { n += c.length; if (n > 2_000_000) { req.destroy(); end({ body: Buffer.concat(parts).toString('utf8') }) } else parts.push(c) })
      res.on('end', () => end({ body: Buffer.concat(parts).toString('utf8') })); res.on('error', () => end(null))
    })
    req.on('error', () => end(null))
  }).catch(() => null)
  if (!r) return null
  if (r.next) return hops > 0 ? fetchPage(r.next, hops - 1) : null
  return pageText(r.body ?? '')
}
export function pageText(html: string) {
  const links = [...html.matchAll(/href=["'](?:mailto:|tel:)([^"'?]+)/gi)].map((m) => { try { return decodeURIComponent(m[1]) } catch { return m[1] } }).join(' ')
  const text = html.replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&#(\d+);/g, (_, n) => { try { return String.fromCodePoint(+n) } catch { return ' ' } })
    .replace(/&eacute;/g, 'é').replace(/&egrave;/g, 'è').replace(/&ccedil;/g, 'ç').replace(/&#x27;|&rsquo;|&#39;/g, '’')
  return `${text} ${links}`.replace(/\s+/g, ' ')
}
