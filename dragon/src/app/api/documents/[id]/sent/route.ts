import { route } from '@/server/http'
import { markSent } from '@/server/resources'
/** Consigne un envoi effectué par l'utilisateur dans sa messagerie. L'application n'envoie jamais de mail. */
export const POST = route<{ id: string }>('sponsoring', (_r, { params, user }) => markSent(params.id, user))
