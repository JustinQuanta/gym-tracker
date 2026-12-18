import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  Smartphone, Dumbbell, Sparkles, LineChart, Users, Target, Bell, KeyRound, ChevronDown, Check, MoreHorizontal, Crown, AlarmClock, ClipboardList,
} from 'lucide-react'
import { Button, Screen } from '../components/ui'
import { cx } from '../lib/util'

export const GUIDE_SEEN_KEY = 'ironpair.guideSeen'

interface Section { id: string; icon: typeof Dumbbell; title: string; sub: string; body: ReactNode; go?: { label: string; to: string } }

const B = ({ children }: { children: ReactNode }) => <b className="font-semibold text-ink">{children}</b>
const Steps = ({ items }: { items: ReactNode[] }) => (
  <ol className="space-y-2">
    {items.map((it, i) => (
      <li key={i} className="flex gap-3">
        <span className="num mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent/15 text-[11px] font-bold text-accent">{i + 1}</span>
        <span>{it}</span>
      </li>
    ))}
  </ol>
)
const Tip = ({ children }: { children: ReactNode }) => <div className="mt-3 rounded-xl bg-surface-2 px-3 py-2 text-[13px]">💡 {children}</div>

const SECTIONS: Section[] = [
  {
    id: 'install', icon: Smartphone, title: 'Put it on your phone', sub: 'Home-screen app for iPhone and Android',
    body: (
      <>
        <div className="mb-1 font-semibold text-ink">iPhone</div>
        <Steps items={[<>Open the IronPair link in <B>Safari</B>.</>, <>Tap <B>Share</B>, then <B>Add to Home Screen</B>.</>, <>Open IronPair from the new icon and sign in again. The icon app has its own login, separate from Safari.</>]} />
        <div className="mb-1 mt-4 font-semibold text-ink">Android</div>
        <Steps items={[<>Open the link in <B>Chrome</B>.</>, <>Tap <B>⋮</B>, then <B>Install app</B> (or Add to Home screen).</>]} />
        <Tip>IronPair isn't in the App Store or Play Store. It's a web app, and installing it from the browser gives you the full-screen app, offline logging and reminders.</Tip>
      </>
    ),
  },
  {
    id: 'templates', icon: ClipboardList, title: 'Templates', sub: 'Plan your workouts. No clock running',
    body: (
      <>
        <p>A template is a saved plan: which exercises, in what order, and how many sets. Set them up <B>before</B> the gym, so the workout clock only measures the actual workout.</p>
        <Steps items={[
          <>On Home, tap <B>Templates</B>.</>,
          <>Tap <B>New</B> and add exercises, or <B>Add</B> a suggested one (Big 3 Day, Upper Body, Lower Body) and change it. You can also <B>Copy</B> a crew mate's template.</>,
          <>Use <B>−/+</B> for the number of sets and <B>↑</B> to reorder. Tap <B>Save</B>.</>,
        ]} />
        <p className="mt-2">You can make as many templates as you like. Weights and reps aren't stored in the template. They're filled in from your smart targets each time you start.</p>
        <Tip>Finished a good session without a template? Open it in <B>History</B> and tap <B>Save as template</B>.</Tip>
      </>
    ),
    go: { label: 'Open Templates', to: '/templates' },
  },
  {
    id: 'log', icon: Dumbbell, title: 'Log a workout', sub: 'Sets, reps, rest timer, PRs',
    body: (
      <>
        <Steps items={[
          <>Tap <B>Start workout</B> on Home (or the <B>+ Start</B> button at the bottom). Pick one of your templates to see a preview, then tap <B>Start workout</B>. Or pick <B>Empty workout</B>. The clock starts at that moment.</>,
          <>Enter weight and reps for each set. The grey numbers are what you did last time. For <B>dumbbells</B>, enter the weight of <B>one dumbbell</B> (a pair of 20s = 20 kg), so everyone in the crew counts the same way. For <B>barbells</B>, type the <B>plates on one side</B> (20 kg each side = 20): the app adds the bar and saves the total. Switch to totals in Settings. A <B>plate picture</B> under each barbell exercise shows what to load on each side for your next set; tap it for the full plate calculator.</>,
          <>Tap <Check size={14} className="inline text-accent" strokeWidth={3} /> when a set is done. A 🏆 pops up if it's a new record.</>,
          <>Tap a <B>set number</B> to mark it as warm-up, drop set or failure, or to add RPE (how hard it felt).</>,
          <>Tap <MoreHorizontal size={14} className="inline" /> next to an exercise for <B>warm-up sets</B>, the <B>plate calculator</B>, its history, or to reorder or remove it. Warm-ups are 2 sets: barbells about 50% × 5 then 75% × 3; dumbbells, machines and cables about 50% × 8 then 75% × 4.</>,
          <>Tap <B>Finish</B>, add today's bodyweight if you weighed in, and save.</>,
        ]} />
        <div className="mb-1 mt-4 flex items-center gap-1.5 font-semibold text-ink"><AlarmClock size={15} className="text-accent" />Rest timer</div>
        <ul className="list-disc space-y-1 pl-5">
          <li>Ticking a set starts that exercise's rest (3:00 for the Big 3) and shows your <B>next set</B>.</li>
          <li><B>−15 / +15</B> adjust it. Tap <B>Save … for [exercise]</B> to make that your rest for the exercise from now on.</li>
          <li>When rest is up it beeps, turns gold and keeps counting, so you can see if you're over.</li>
          <li><B>"Rested 2:41"</B> appears between completed sets, and the finish screen shows your average.</li>
          <li>Tap the <AlarmClock size={13} className="inline" /> button at the top to start a timer by hand, or turn off auto-start.</li>
        </ul>
        <Tip>Started too early? Tap the clock at the top of the workout to restart it from now. Your logged sets are kept.</Tip>
        <Tip>No signal at the gym? Keep logging. The workout is saved on your phone and uploads when you're back online. If you close the app mid-workout, it picks up where you left off.</Tip>
      </>
    ),
  },
  {
    id: 'targets', icon: Sparkles, title: 'Smart targets', sub: 'What to lift next session, and why',
    body: (
      <>
        <p>Each exercise has a rep range (squat and bench 5–8, deadlift 3–6). IronPair uses <B>double progression</B>:</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Hit the <B>top of the range on every set</B> → add weight next time (+2.5 kg bench, +5 kg squat and deadlift).</li>
          <li>Somewhere <B>inside the range</B> → same weight, aim for one more rep.</li>
          <li>Miss the bottom of the range <B>twice in a row</B> → drop about 10% and build back up.</li>
          <li>More than <B>3 weeks off</B> → start about 10% lighter.</li>
        </ul>
        <p className="mt-2">Targets appear on Home and on each exercise during a workout. Tap one to see the reason.</p>
        <Tip>Want a different rep range, step or bar weight (e.g. a 15 kg bar)? Open <B>Progress</B>, tap the exercise, then the ⚙️ icon.</Tip>
      </>
    ),
    go: { label: 'See your targets', to: '/' },
  },
  {
    id: 'progress', icon: LineChart, title: 'Progress and strength standards', sub: 'How you compare with lifters worldwide',
    body: (
      <>
        <p><B>Est. 1RM</B> (one-rep max) is calculated from any set of 12 reps or fewer, so you never have to test a true max.</p>
        <p className="mt-2">The <B>Progress</B> tab places your squat, bench and deadlift on a ladder from Beginner to Elite, based on your bodyweight, sex and age, with the percentile of gym-goers you're stronger than. Coloured dots show your crew mates.</p>
        <p className="mt-2"><B>DOTS</B> is the score powerlifting uses to compare lifters of different bodyweights. Tap any exercise for charts, your crew's lines on the same graph, and rep records.</p>
        <Tip>Keep your bodyweight up to date (in Settings or when you finish a workout) so the comparisons stay fair.</Tip>
      </>
    ),
    go: { label: 'Open Progress', to: '/progress' },
  },
  {
    id: 'crew', icon: Users, title: 'Crew and leaderboard', sub: 'Train together, push each other',
    body: (
      <>
        <Steps items={[<>One person opens <B>Crew</B> and taps <B>Create crew</B> to get an invite code.</>, <>Everyone else enters that code under <B>Join</B>. Up to 10 people per crew.</>]} />
        <div className="mb-1 mt-4 flex items-center gap-1.5 font-semibold text-ink"><Crown size={15} className="text-gold" />Leaderboard boards</div>
        <ul className="list-disc space-y-1 pl-5">
          <li><B>Improved</B>: how much your squat, bench and deadlift went up, as a % of <i>your own</i> starting point. Someone benching 60 kg who adds 6 kg (+10%) beats someone benching 120 kg who adds 6 kg (+5%), so everyone has a fair shot. Switch to <B>All exercises</B> to include machines, dumbbells and cables: each exercise is compared with <i>your own</i> start on it (so different machine brands don't matter), then averaged. An exercise counts once you've done it in 2 sessions, and it can add at most +50%, so a brand-new exercise can't win on its own.</li>
          <li><B>Showed up</B>: sessions done vs. your <i>own</i> weekly goal.</li>
          <li><B>PRs</B>: new records set in the period.</li>
          <li><B>DOTS</B>: pound-for-pound strength.</li>
        </ul>
        <p className="mt-2">Switch between 4 weeks, 12 weeks and all time. 🔥 is your streak of weeks hitting your goal.</p>
        <p className="mt-2">In <B>Head to head</B>, tap a name to compare lifts with that person. Below the Big 3, <B>Other exercises</B> lists everything you've both logged, as <B>× BW</B> (best estimated 1RM ÷ bodyweight, so lighter lifters aren't at a disadvantage) or in kg. Dumbbells are fair anywhere; machines and cables only if you used the same one. Open anyone's workout in the feed and tap 💪 to cheer them on.</p>
      </>
    ),
    go: { label: 'Open Crew', to: '/crew' },
  },
  {
    id: 'goals', icon: Target, title: 'Goals', sub: 'Set a target and track it',
    body: (
      <>
        <p>Open <B>Goals</B> from Home and tap <B>New</B>. Pick <B>any exercise</B> from the full library (search or filter by muscle group), or set a bodyweight target, with an optional deadline.</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Weighted exercises: a target <B>estimated 1RM</B> (e.g. 100 kg bench).</li>
          <li>Bodyweight exercises (pull-ups, dips, push-ups…): a target <B>reps in one set</B>. Plank goals are in seconds.</li>
        </ul>
        <p className="mt-2">IronPair suggests a realistic next target (your next strength tier), shows a progress bar, and estimates when you'll get there from your recent trend. Your crew can see your goals and you can see theirs.</p>
      </>
    ),
    go: { label: 'Open Goals', to: '/goals' },
  },
  {
    id: 'reminders', icon: Bell, title: 'Reminders', sub: 'Gym-day nudges and crew alerts',
    body: (
      <>
        <Steps items={[<>Open <B>Settings</B> → <B>Reminders</B> and turn on notifications.</>, <>Pick your gym days and a time.</>]} />
        <p className="mt-3">You'll get a reminder on gym days you haven't trained yet, a Friday check-in if you're behind on your weekly goal, and an alert when a crew mate finishes a workout or sets a PR.</p>
        <Tip>On iPhone, notifications only work from the home-screen app (iOS 16.4 or later), not from Safari.</Tip>
      </>
    ),
    go: { label: 'Set up reminders', to: '/settings' },
  },
  {
    id: 'account', icon: KeyRound, title: 'Account and data', sub: 'Passwords, export, sign out',
    body: (
      <>
        <ul className="list-disc space-y-1 pl-5">
          <li>Can't sign in? Tap the 👁 eye to check the password, or use <B>Forgot password?</B>. The email link lets you choose a new password.</li>
          <li><B>Settings</B> → <B>Barbell weights</B>: type <B>plates per side</B> (default) or the full <B>total</B>. Either way the total is what's saved and compared.</li>
          <li><B>Settings</B> → <B>Export workouts (CSV)</B> downloads your full history for a spreadsheet.</li>
          <li>Tap any workout in <B>History</B> to edit, share or delete it.</li>
        </ul>
      </>
    ),
  },
]

export default function Guide() {
  const nav = useNavigate()
  const [params] = useSearchParams()
  const [open, setOpen] = useState<string | null>(params.get('s') ?? 'install')
  useEffect(() => { localStorage.setItem(GUIDE_SEEN_KEY, '1') }, [])
  useEffect(() => {
    const s = params.get('s')
    if (!s) return
    setOpen(s)
    requestAnimationFrame(() => document.getElementById(`guide-${s}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }))
  }, [params])

  return (
    <Screen title="How to use IronPair" back>
      <p className="mb-4 text-[15px] text-muted">A two-minute tour. Tap a topic to open it. You can come back any time from the <b className="text-ink">?</b> on Home or from Settings.</p>
      <div className="space-y-2">
        {SECTIONS.map((s) => {
          const isOpen = open === s.id
          const Icon = s.icon
          return (
            <div key={s.id} id={`guide-${s.id}`} className="scroll-mt-32 rounded-[20px] bg-surface">
              <button onClick={() => setOpen(isOpen ? null : s.id)} aria-expanded={isOpen} className="flex w-full items-center gap-3 p-4 text-left">
                <div className="rounded-xl bg-accent/15 p-2 text-accent"><Icon size={20} /></div>
                <div className="min-w-0 flex-1">
                  <div className="text-[16px] font-semibold">{s.title}</div>
                  <div className="truncate text-[13px] text-muted">{s.sub}</div>
                </div>
                <ChevronDown size={20} className={cx('text-muted transition', isOpen && 'rotate-180')} />
              </button>
              {isOpen && (
                <div className="px-4 pb-4 text-[14px] leading-relaxed text-ink/80">
                  {s.body}
                  {s.go && <Button variant="secondary" block className="mt-4" onClick={() => nav(s.go!.to)}>{s.go.label}</Button>}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </Screen>
  )
}
