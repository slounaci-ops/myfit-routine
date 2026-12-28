import { redirect } from 'next/navigation'
import { currentUser } from '@/server/auth'
import { Shell } from '@/components/shell'
export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await currentUser()
  if (!user) redirect('/connexion')
  return <Shell user={user}>{children}</Shell>
}
