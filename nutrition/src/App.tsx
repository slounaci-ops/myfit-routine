import { lazy, Suspense, useEffect, useRef } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { BottomNav } from './components/BottomNav'
import { useProfile, useTheme } from './hooks/data'
import Today from './pages/Today'

const Onboarding = lazy(() => import('./pages/Onboarding'))
const AddFood = lazy(() => import('./pages/AddFood'))
const Menus = lazy(() => import('./pages/Menus'))
const Shopping = lazy(() => import('./pages/Shopping'))
const Foods = lazy(() => import('./pages/Foods'))
const Progress = lazy(() => import('./pages/Progress'))
const Profile = lazy(() => import('./pages/Profile'))

const FULLSCREEN = ['/bienvenue', '/ajouter']

export default function App() {
  const profile = useProfile()
  const loc = useLocation()
  const nav = useNavigate()
  useTheme(profile?.theme)
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [loc.pathname])
  const checked = useRef(false)
  useEffect(() => {
    if (!profile || checked.current) return
    checked.current = true
    if (!profile.onboarded && loc.pathname !== '/bienvenue') nav('/bienvenue', { replace: true })
  }, [profile, loc.pathname, nav])
  if (!profile) return <Splash />
  const fullscreen = FULLSCREEN.some((p) => loc.pathname.startsWith(p))
  return (
    <div className="mx-auto min-h-dvh max-w-lg">
      <Suspense fallback={<Splash />}>
        <Routes>
          <Route path="/" element={<Today />} />
          <Route path="/bienvenue" element={<Onboarding />} />
          <Route path="/ajouter" element={<AddFood />} />
          <Route path="/menus" element={<Menus />} />
          <Route path="/courses" element={<Shopping />} />
          <Route path="/aliments" element={<Foods />} />
          <Route path="/progres" element={<Progress />} />
          <Route path="/profil" element={<Profile />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      {!fullscreen && <BottomNav />}
    </div>
  )
}

function Splash() {
  return (
    <div className="flex min-h-dvh items-center justify-center">
      <div className="h-10 w-10 animate-pulse rounded-full bg-sage-soft" />
    </div>
  )
}
