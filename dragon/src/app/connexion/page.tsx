import { redirect } from 'next/navigation'
import { currentUser, hasUsers } from '@/server/auth'
import { LoginForm } from './form'
export default async function Page() {
  if (await currentUser()) redirect('/')
  return <LoginForm first={!(await hasUsers())} needsToken={!!process.env.SETUP_TOKEN || !!process.env.VERCEL} />
}
