import { NavLink, useNavigate } from 'react-router-dom'
import { Home, History, TrendingUp, Users, Plus, Timer } from 'lucide-react'
import { useActiveWorkout } from '../lib/store'
import { cx } from '../lib/util'
import { useEffect, useState } from 'react'
import { clock } from '../lib/util'

const tabs = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/history', label: 'History', icon: History },
  null,
  { to: '/progress', label: 'Progress', icon: TrendingUp },
  { to: '/crew', label: 'Crew', icon: Users },
]

export default function TabBar() {
  const [active] = useActiveWorkout()
  const nav = useNavigate()
  const [, tick] = useState(0)
  useEffect(() => { if (!active) return; const t = setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(t) }, [active])
  return (
    <div className="fixed inset-x-0 bottom-0 z-30">
      {active && (
        <button onClick={() => nav('/workout')} className="press mx-3 mb-2 flex w-[calc(100%-24px)] items-center gap-3 rounded-2xl bg-accent px-4 py-3 text-accent-ink shadow-lg shadow-black/40">
          <Timer size={20} />
          <div className="flex-1 text-left">
            <div className="text-[13px] font-medium opacity-70">Workout in progress</div>
            <div className="text-[15px] font-bold">{active.name}</div>
          </div>
          <div className="num text-[17px] font-bold">{clock((Date.now() - +new Date(active.started_at)) / 1000)}</div>
        </button>
      )}
      <nav className="pb-safe border-t border-line bg-bg/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-lg items-end justify-around px-2 pt-2">
          {tabs.map((t, i) =>
            t ? (
              <NavLink key={t.to} to={t.to} end={t.to === '/'}
                className={({ isActive }) => cx('flex w-16 flex-col items-center gap-0.5 pb-1 text-[10px] font-medium', isActive ? 'text-accent' : 'text-muted')}>
                <t.icon size={24} strokeWidth={2} />
                {t.label}
              </NavLink>
            ) : (
              <button key={i} aria-label={active ? 'Back to workout' : 'Start workout'} onClick={() => nav(active ? '/workout' : '/?start=1')}
                className="press -mt-5 flex w-16 flex-col items-center gap-0.5 pb-1 text-[10px] font-semibold text-accent">
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-accent text-accent-ink shadow-lg shadow-accent/20">{active ? <Timer size={26} strokeWidth={2.5} /> : <Plus size={28} strokeWidth={2.75} />}</span>
                {active ? 'Workout' : 'Start'}
              </button>
            ),
          )}
        </div>
      </nav>
    </div>
  )
}
