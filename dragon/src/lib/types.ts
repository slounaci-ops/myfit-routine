export type FactStatus = 'verifiee' | 'a_confirmer' | 'non_trouvee' | 'manuel'
export type FieldMeta = { status: FactStatus; url?: string; note?: string; checkedAt?: string }
export type Basis = 'fait' | 'estimation' | 'manuel'
export type PartnerCriterion = { key: string; label: string; max: number; value: number; reason: string; basis: Basis }
export type OfferPerk = { label: string; right?: string }
export type SectionKind = 'cover' | 'text'
export type DocSection = { key: string; title: string; content: string; kind?: SectionKind }

export type Fact = { field: string; value: string; status: FactStatus; url: string; note: string }
export type FoundContact = { firstName: string; lastName: string; role: string; email: string; phone: string; linkedin: string; status: FactStatus; url: string }
export type Candidate = { name: string; description: string; website: string; siren?: string }
export type Source = { url: string; title: string }
export type ResearchResult = {
  query: string
  provider: 'claude' | 'tavily' | 'registre' | 'demo'
  candidates: Candidate[]
  facts: Fact[]
  contacts: FoundContact[]
  /** Analyses : toujours présentées comme des estimations de l'IA, jamais comme des faits. */
  analysis: { strategy: string; whyInterested: string; request: string; partnershipType: string; amount: number; amountReason: string; counterparts: string }
  sources: Source[]
  warnings: string[]
}
