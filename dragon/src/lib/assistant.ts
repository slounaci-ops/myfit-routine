/** Actions proposées par l'assistant : elles ne s'exécutent qu'après confirmation dans l'interface. */
export type AssistantAction =
  | { kind: 'create'; label: string; items: { name: string; category: string }[] }
  | { kind: 'research'; label: string; names: string[] }
  | { kind: 'leads'; label: string; query: string; count: number }
  | { kind: 'generate'; label: string; type: string; tone: string; partners: { id: string; name: string }[] }
  | { kind: 'status'; label: string; partnerId: string; status: string }
  | { kind: 'followup'; label: string; partnerId: string; date: string }
  | { kind: 'delete'; label: string; partnerId: string }
export type AssistantReply = { text: string; actions: AssistantAction[]; mode: 'ia' | 'regles' }
