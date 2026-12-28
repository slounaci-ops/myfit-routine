import type { Candidate, Fact } from '@/lib/types'
/** Annuaire public des entreprises (État français) : gratuit et sans clé. */
const BASE = 'https://recherche-entreprises.api.gouv.fr/search'
export type RegistryCompany = { siren: string; name: string; address: string; postalCode: string; city: string; naf: string; url: string }
type Raw = { siren: string; nom_complet?: string; nom_raison_sociale?: string; siege?: { adresse?: string; code_postal?: string; libelle_commune?: string; activite_principale?: string; statut_diffusion_etablissement?: string } }

export async function queryRegistry(params: Record<string, string>): Promise<RegistryCompany[]> {
  const res = await fetch(`${process.env.REGISTRY_URL || BASE}?${new URLSearchParams({ etat_administratif: 'A', per_page: '10', ...params })}`, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(10_000) })
  if (!res.ok) throw new Error(`annuaire : ${res.status}`)
  const data = (await res.json()) as { results?: Raw[] }
  // Les entreprises ayant refusé la diffusion de leurs données sont exclues.
  return (data.results ?? []).filter((r) => r.siege?.statut_diffusion_etablissement !== 'P').map((r) => ({
    siren: r.siren, name: r.nom_complet || r.nom_raison_sociale || '', address: (r.siege?.adresse ?? '').replace(new RegExp(`\\s*${r.siege?.code_postal ?? '#'}.*$`), ''),
    postalCode: r.siege?.code_postal ?? '', city: r.siege?.libelle_commune ?? '', naf: r.siege?.activite_principale ?? '', url: `https://annuaire-entreprises.data.gouv.fr/entreprise/${r.siren}`,
  })).filter((r) => r.name)
}
export const toCandidate = (c: RegistryCompany): Candidate => ({ name: c.name, siren: c.siren, website: '', description: [c.city && `Siège : ${c.postalCode} ${c.city}`, `SIREN ${c.siren}`, c.naf && `activité ${c.naf}`].filter(Boolean).join(' — ') })
export function registryFacts(c: RegistryCompany): Fact[] {
  const note = 'Siège social selon l’annuaire public des entreprises'
  return ([['siren', c.siren], ['address', c.address], ['postalCode', c.postalCode], ['city', c.city]] as const).filter(([, v]) => v).map(([field, value]) => ({ field, value, status: 'verifiee' as const, url: c.url, note }))
}

const NAF: [RegExp, Record<string, string>, string][] = [
  [/s[ée]curit[ée]|gardien/i, { activite_principale: '80.10Z' }, 'Sécurité privée'], [/btp|b[âa]timent|construction|travaux/i, { section_activite_principale: 'F' }, 'Bâtiment et travaux publics'],
  [/immobili/i, { activite_principale: '68.31Z' }, 'Agence immobilière'], [/concession|automobile|garage|voiture/i, { activite_principale: '45.11Z' }, 'Concession automobile'],
  [/salles? de sport|fitness|musculation/i, { activite_principale: '93.13Z' }, 'Salle de sport'], [/restaura|traiteur/i, { activite_principale: '56.10A,56.21Z' }, 'Restauration'],
  [/logisti|transport/i, { activite_principale: '52.29B,49.41A,49.41B' }, 'Logistique et transport'], [/int[ée]rim|travail temporaire|recrutement/i, { activite_principale: '78.20Z' }, 'Travail temporaire'],
  [/nettoyage|propret[ée]/i, { activite_principale: '81.21Z,81.22Z' }, 'Nettoyage'], [/imprim/i, { activite_principale: '18.12Z' }, 'Imprimerie'],
  [/photo/i, { activite_principale: '74.20Z' }, 'Photographie'], [/vid[ée]/i, { activite_principale: '59.11A,59.11B' }, 'Production vidéo'],
  [/h[ôo]tel|h[ée]bergement/i, { activite_principale: '55.10Z' }, 'Hôtellerie'], [/assur/i, { activite_principale: '65.12Z,66.22Z' }, 'Assurance'], [/banque/i, { activite_principale: '64.19Z' }, 'Banque'],
]
export function nafFor(q: string) { const m = NAF.find(([rx]) => rx.test(q)); return m ? { params: m[1], sector: m[2] } : null }
export async function registryLeads(q: string, count: number) {
  const naf = nafFor(q)
  // Au moins 10 salariés : évite les structures sans activité ou sans moyens de sponsoring.
  const size = { tranche_effectif_salarie: '11,12,21,22,31,32,41,42,51,52,53' }
  const params: Record<string, string> = { departement: '59', per_page: String(Math.min(25, count)), ...(naf ? naf.params : { q }) }
  let list = await queryRegistry({ ...params, ...size })
  if (!list.length) list = await queryRegistry(params)
  return { sector: naf?.sector ?? '', list: list.slice(0, count) }
}
