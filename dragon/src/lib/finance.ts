import { CLOSED } from './constants'
export type Formula = 'samedi' | 'weekend'
type Line = { id: string; label: string; saturday: number; weekend: number; toComplete?: boolean }
type Contribution = { partnerId: string; kind: string; confirmed: number; realized: number; budgetLineId: string | null }
type Expense = { budgetLineId: string | null; amount: number; status: string }
type Revenue = { type: string; expected: number; received: number }
type PartnerAsk = { amountRequested: number; inKindRequested: number; status: string; archived: boolean; kind: string }

const r = (n: number) => Math.round(n * 100) / 100
const sum = <T,>(a: T[], f: (x: T) => number) => r(a.reduce((s, x) => s + (Number(f(x)) || 0), 0))

/**
 * Synthèse financière. Règles :
 * - une prise en charge en nature ne réduit QUE le poste auquel elle est affectée, dans la limite du montant de ce poste ;
 * - elle n'est jamais additionnée aux recettes financières ;
 * - une prise en charge sans poste est signalée mais ne réduit rien (sinon l'économie serait fictive).
 */
export function computeFinance(d: {
  lines: Line[]; contributions: Contribution[]; expenses: Expense[]; revenues: Revenue[]; partners: PartnerAsk[]; formula: Formula; openingBalance: number
}) {
  const lines = d.lines.map((l) => {
    const budget = r(d.formula === 'samedi' ? l.saturday : l.weekend)
    const nature = d.contributions.filter((c) => c.kind === 'nature' && c.budgetLineId === l.id)
    const declared = sum(nature, (c) => c.confirmed)
    const covered = Math.min(declared, budget)
    const realized = Math.min(sum(nature, (c) => c.realized), budget)
    const exp = d.expenses.filter((e) => e.budgetLineId === l.id)
    return {
      id: l.id, label: l.label, toComplete: !!l.toComplete, budget, covered, realized, excess: r(declared - covered), remaining: r(budget - covered),
      committed: sum(exp, (e) => e.amount), paid: sum(exp.filter((e) => e.status === 'payee'), (e) => e.amount),
    }
  })
  const cash = d.contributions.filter((c) => c.kind === 'financier')
  const open = d.partners.filter((p) => !p.archived && p.kind === 'entreprise' && !CLOSED.includes(p.status))
  const rev = (t: string) => d.revenues.filter((x) => x.type === t)
  const budget = sum(lines, (l) => l.budget)
  const inKindConfirmed = sum(lines, (l) => l.covered)
  const inKindRealized = sum(lines, (l) => l.realized)
  const cashConfirmed = sum(cash, (c) => c.confirmed)
  const cashReceived = sum(cash, (c) => c.realized)
  const ticketing = sum(rev('billetterie'), (x) => x.expected)
  const gala = sum(rev('gala'), (x) => x.expected)
  const other = sum(rev('autre'), (x) => x.expected)
  const committed = sum(d.expenses, (e) => e.amount)
  const paid = sum(d.expenses.filter((e) => e.status === 'payee'), (e) => e.amount)
  const netBudget = r(budget - inKindConfirmed)
  const income = r(cashConfirmed + ticketing + gala + other)
  return {
    lines, budget, netBudget, committed, paid,
    cashRequested: sum(open, (p) => p.amountRequested), cashConfirmed, cashReceived,
    inKindRequested: sum(open, (p) => p.inKindRequested), inKindConfirmed, inKindRealized,
    unassigned: sum(d.contributions.filter((c) => c.kind === 'nature' && !lines.some((l) => l.id === c.budgetLineId)), (c) => c.confirmed),
    excess: sum(lines, (l) => l.excess),
    ticketing, gala, other,
    toFinance: Math.max(0, r(netBudget - income)),
    result: r(income - netBudget),
    treasury: r(d.openingBalance + cashReceived + sum(d.revenues, (x) => x.received) - paid),
  }
}
export type Finance = ReturnType<typeof computeFinance>

export type SimInput = {
  participants: number; price: number; sessions: number; pros: number; proPrice: number; gala: number; sponsoring: number; expenses: number
  vat: number; commission: number; commissionFixed: number
}
export const DEFAULT_SIM: SimInput = { participants: 120, price: 90, sessions: 2, pros: 25, proPrice: 150, gala: 0, sponsoring: 10000, expenses: 42896, vat: 0, commission: 3, commissionFixed: 0 }
/** Les prix sont TTC par personne et par session ; la commission porte sur le TTC encaissé. */
export function simulate(i: SimInput) {
  const publicTickets = i.participants * i.sessions
  const tickets = publicTickets + i.pros
  const gross = r(publicTickets * i.price + i.pros * i.proPrice)
  const net = r(gross / (1 + i.vat / 100))
  const vatDue = r(gross - net)
  const fees = r(gross * (i.commission / 100) + tickets * i.commissionFixed)
  const income = r(net - fees + i.gala + i.sponsoring)
  const result = r(income - i.expenses)
  const perPerson = i.sessions * (i.price / (1 + i.vat / 100) - i.price * (i.commission / 100) - i.commissionFixed)
  const others = r(income - i.participants * perPerson)
  const breakEven = perPerson > 0 ? Math.max(0, Math.ceil(r((i.expenses - others) / perPerson))) : null
  return { gross, vatDue, fees, ticketingNet: r(net - fees), income, result, breakEven, margin: income ? r((result / income) * 100) : 0 }
}
