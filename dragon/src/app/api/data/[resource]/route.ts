import { route } from '@/server/http'
import { createResource, listResource, resource } from '@/server/resources'
import { HttpError } from '@/server/auth'
import { hasRole } from '@/lib/constants'
export const GET = route<{ resource: string }>('lecture', (req, { params }) => listResource(params.resource, new URL(req.url).searchParams.get('partnerId')))
export const POST = route<{ resource: string }>('lecture', async (req, { params, user }) => {
  if (!hasRole(user.role, resource(params.resource).write)) throw new HttpError(403, 'Votre rôle ne permet pas cette action.')
  return createResource(params.resource, await req.json(), user)
})
