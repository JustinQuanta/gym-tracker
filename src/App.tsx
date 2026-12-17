import { useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useStore } from './lib/store'
import TabBar from './components/TabBar'
import Auth from './pages/Auth'
import Onboarding from './pages/Onboarding'
import Home from './pages/Home'
import History from './pages/History'
import WorkoutDetail from './pages/WorkoutDetail'
import ActiveWorkout from './pages/ActiveWorkout'
import Progress from './pages/Progress'
import ExerciseDetail from './pages/ExerciseDetail'
import Crew from './pages/Crew'
import Goals from './pages/Goals'
import Settings from './pages/Settings'
import RoutineEditor from './pages/RoutineEditor'
import ResetPassword from './pages/ResetPassword'
import Templates from './pages/Templates'
import Guide from './pages/Guide'

export default function App() {
  const { session, ready, me, recovering } = useStore()
  const loc = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [loc.pathname])
  if (!ready) return <Splash />
  if (!session) return <Auth />
  if (recovering) return <ResetPassword />
  if (!me) return <Splash />
  if (!me.sex || !me.bodyweight_kg) return <Onboarding />
  const hideTabs = loc.pathname.startsWith('/workout') || loc.pathname.startsWith('/routines/') || loc.pathname.startsWith('/templates/')
  return (
    <>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/history" element={<History />} />
        <Route path="/history/:id" element={<WorkoutDetail />} />
        <Route path="/workout" element={<ActiveWorkout />} />
        <Route path="/progress" element={<Progress />} />
        <Route path="/progress/:id" element={<ExerciseDetail />} />
        <Route path="/crew" element={<Crew />} />
        <Route path="/goals" element={<Goals />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/guide" element={<Guide />} />
        <Route path="/templates" element={<Templates />} />
        <Route path="/templates/:id" element={<RoutineEditor />} />
        <Route path="/routines/:id" element={<RoutineEditor />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {!hideTabs && <TabBar />}
    </>
  )
}

function Splash() {
  return (
    <div className="flex h-full items-center justify-center">
      <img src="./icon.svg" alt="" className="h-16 w-16 animate-pulse rounded-2xl" />
    </div>
  )
}
