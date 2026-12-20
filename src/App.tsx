import { lazy, Suspense, useEffect, useRef } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { BottomNav } from './components/BottomNav'
import { useActiveSession, useProfile, useTheme } from './hooks/data'
import Home from './pages/Home'

const Onboarding = lazy(() => import('./pages/Onboarding'))
const Training = lazy(() => import('./pages/Training'))
const Builder = lazy(() => import('./pages/Builder'))
const Preview = lazy(() => import('./pages/Preview'))
const Live = lazy(() => import('./pages/Live'))
const Summary = lazy(() => import('./pages/Summary'))
const Exercises = lazy(() => import('./pages/Exercises'))
const ExerciseDetail = lazy(() => import('./pages/ExerciseDetail'))
const Progress = lazy(() => import('./pages/Progress'))
const SessionDetail = lazy(() => import('./pages/SessionDetail'))
const Profile = lazy(() => import('./pages/Profile'))
const ProfileEdit = lazy(() => import('./pages/ProfileEdit'))
const Machines = lazy(() => import('./pages/Machines'))
const BodyTracking = lazy(() => import('./pages/BodyTracking'))
const DataPrivacy = lazy(() => import('./pages/DataPrivacy'))
const Planner = lazy(() => import('./pages/Planner'))
const Tools = lazy(() => import('./pages/Tools'))
const Achievements = lazy(() => import('./pages/Achievements'))

const FULLSCREEN = ['/seance', '/bienvenue']

export default function App() {
  const profile = useProfile()
  const active = useActiveSession()
  const loc = useLocation()
  const nav = useNavigate()
  useTheme(profile?.theme)

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [loc.pathname])

  // Premier lancement → questionnaire (vérifié une seule fois, au démarrage)
  const checked = useRef(false)
  useEffect(() => {
    if (!profile || checked.current) return
    checked.current = true
    if (!profile.onboarded && loc.pathname !== '/bienvenue') nav('/bienvenue', { replace: true })
  }, [profile, loc.pathname, nav])

  if (!profile) return <Splash />

  const fullscreen = FULLSCREEN.some((p) => loc.pathname === p || loc.pathname.startsWith(p + '/')) && !loc.pathname.startsWith('/seance/bilan')

  return (
    <div className="mx-auto min-h-dvh max-w-lg">
      <Suspense fallback={<Splash />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/bienvenue" element={<Onboarding />} />
          <Route path="/entrainement" element={<Training />} />
          <Route path="/entrainement/creer" element={<Builder />} />
          <Route path="/entrainement/apercu" element={<Preview />} />
          <Route path="/seance" element={<Live />} />
          <Route path="/seance/bilan/:id" element={<Summary />} />
          <Route path="/exercices" element={<Exercises />} />
          <Route path="/exercices/:id" element={<ExerciseDetail />} />
          <Route path="/progression" element={<Progress />} />
          <Route path="/progression/seance/:id" element={<SessionDetail />} />
          <Route path="/profil" element={<Profile />} />
          <Route path="/profil/infos" element={<ProfileEdit />} />
          <Route path="/profil/machines" element={<Machines />} />
          <Route path="/profil/corps" element={<BodyTracking />} />
          <Route path="/profil/donnees" element={<DataPrivacy />} />
          <Route path="/planning" element={<Planner />} />
          <Route path="/outils" element={<Tools />} />
          <Route path="/succes" element={<Achievements />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      {!fullscreen && active && loc.pathname !== '/seance' && <ResumeBanner />}
      {!fullscreen && <BottomNav />}
    </div>
  )
}

function ResumeBanner() {
  const nav = useNavigate()
  return (
    <button
      type="button"
      onClick={() => nav('/seance')}
      className="animate-fade-up fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+4.75rem)] z-30 mx-auto flex max-w-md items-center justify-between rounded-2xl bg-ink px-4 py-3 text-left text-bg shadow-xl"
    >
      <span>
        <span className="block text-xs opacity-70">Séance en cours</span>
        <span className="font-semibold">Reprendre ma séance</span>
      </span>
      <span className="rounded-xl bg-sage px-3 py-1.5 text-sm font-semibold text-[#1a1c19]">Reprendre</span>
    </button>
  )
}

function Splash() {
  return (
    <div className="flex min-h-dvh items-center justify-center">
      <div className="h-10 w-10 animate-pulse rounded-full bg-sage-soft" />
    </div>
  )
}
