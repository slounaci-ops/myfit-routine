export function PartnerLogo({ name, fileId, size = 38 }: { name: string; fileId?: string | null; size?: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  if (fileId) return <img src={`/api/files/${fileId}`} alt="" style={{ width: size, height: size }} className="shrink-0 rounded border border-filet bg-white object-contain p-0.5" />
  const ini = name.replace(/^(l’|l'|le |la |groupe |hôtel )/i, '').split(/[\s-]+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('')
  return <span aria-hidden style={{ width: size, height: size, fontSize: size * 0.4 }} className="grid shrink-0 place-items-center rounded bg-[#1d1d23] font-titre font-bold text-[#d8b45a]">{ini}</span>
}
