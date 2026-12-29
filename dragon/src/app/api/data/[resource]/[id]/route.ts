import { route } from '@/server/http'
import { deleteResource, resource, updateResource } from '@/server/resources'
import { HttpError } from '@/server/auth'
import { hasRole } from '@/lib/constants'
type P = { resource: string; id: string }
const no = () => new HttpError(403, 'Votre rôle ne permet pas cette action.')
export const PATCH = route<P>('lecture', async (req, { params, user }) => { if (!hasRole(user.role, resource(params.resource).write)) throw no(); return updateResource(params.resource, params.id, await req.json(), user) })
export const DELETE = route<P>('lecture', async (_req, { params, user }) => { if (!hasRole(user.role, resource(params.resource).del)) throw no(); await deleteResource(params.resource, params.id) })
