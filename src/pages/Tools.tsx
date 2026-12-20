import { Flag, Pause, Play, RotateCcw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button, Card, Chip, PageHeader, ProgressRing, SectionTitle, Segmented, Stepper } from '../components/ui'
import { useNow, useProfile } from '../hooks/data'
import { formatClock } from '../lib/dates'
import { chime, unlockAudio, vibrate } from '../lib/feedback'
import { db } from '../db/db'

/** Chronomètre et minuteur indépendants (basés sur l'horloge : fiables même si l'écran se met en veille) */
export default function Tools() {
  const [tab, setTab] = useState<'chrono' | 'minuteur'>('minuteur')
  return (
    <main className="pb-nav px-5">
      <PageHeader title="Outils" subtitle="Chronomètre & minuteur de récupération" back />
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'minuteur', label: 'Minuteur' },
          { value: 'chrono', label: 'Chronomètre' },
        ]}
      />
      <div className="mt-6">{tab === 'chrono' ? <Stopwatch /> : <Countdown />}</div>
    </main>
  )
}

interface SwState {
  startedAt: number | null
  accMs: number
  laps: number[]
}

function Stopwatch() {
  const [s, setS] = useState<SwState>({ startedAt: null, accMs: 0, laps: [] })
  const loaded = useRef(false)
  useEffect(() => {
    void db.kv.get('stopwatch').then((r) => {
      if (r?.value) setS(r.value as SwState)
      loaded.current = true
    })
  }, [])
  useEffect(() => {
    if (loaded.current) void db.kv.put({ key: 'stopwatch', value: s })
  }, [s])
  const now = useNow(100, s.startedAt !== null)
  const ms = s.accMs + (s.startedAt ? now - s.startedAt : 0)
  const fmt = (x: number) => `${formatClock(x / 1000)},${String(Math.floor((x % 1000) / 100))}`
  return (
    <div className="flex flex-col items-center">
      <p className="my-10 font-display text-7xl font-semibold tabular-nums">{fmt(ms)}</p>
      <div className="flex w-full gap-3">
        <Button size="xl" variant="secondary" block icon={s.startedAt ? <Flag size={20} /> : <RotateCcw size={20} />} onClick={() => (s.startedAt ? setS({ ...s, laps: [ms, ...s.laps] }) : setS({ startedAt: null, accMs: 0, laps: [] }))}>
          {s.startedAt ? 'Tour' : 'Remise à zéro'}
        </Button>
        <Button size="xl" block icon={s.startedAt ? <Pause size={20} /> : <Play size={20} />} onClick={() => (s.startedAt ? setS({ ...s, startedAt: null, accMs: ms }) : setS({ ...s, startedAt: Date.now() }))}>
          {s.startedAt ? 'Pause' : 'Démarrer'}
        </Button>
      </div>
      {s.laps.length > 0 && (
        <Card className="mt-6 w-full divide-y divide-line/60 py-1">
          {s.laps.map((l, i) => (
            <div key={i} className="flex justify-between py-2.5 tabular-nums">
              <span className="text-muted">Tour {s.laps.length - i}</span>
              <span className="font-semibold">{fmt(l - (s.laps[i + 1] ?? 0))}</span>
              <span className="text-muted">{fmt(l)}</span>
            </div>
          ))}
        </Card>
      )}
    </div>
  )
}

function Countdown() {
  const profile = useProfile()
  const [duration, setDuration] = useState(60)
  const [endsAt, setEndsAt] = useState<number | null>(null)
  const [pausedLeft, setPausedLeft] = useState<number | null>(null)
  const now = useNow(200, endsAt !== null)
  const left = endsAt ? Math.max(0, (endsAt - now) / 1000) : pausedLeft ?? duration
  const fired = useRef(false)
  useEffect(() => {
    if (endsAt && left <= 0 && !fired.current) {
      fired.current = true
      if (profile?.sound !== false) chime()
      if (profile?.vibration !== false) vibrate()
      setEndsAt(null)
      setPausedLeft(0)
    }
  }, [left, endsAt, profile])
  const start = () => {
    unlockAudio()
    fired.current = false
    setEndsAt(Date.now() + (pausedLeft && pausedLeft > 0 ? pausedLeft : duration) * 1000)
    setPausedLeft(null)
  }
  return (
    <div className="flex flex-col items-center">
      <ProgressRing value={left / duration} size={260} stroke={14}>
        <div className="text-center">
          <p className="font-display text-6xl font-semibold tabular-nums">{formatClock(Math.ceil(left))}</p>
          {left === 0 && pausedLeft === 0 && <p className="text-sage-strong">Terminé ✓</p>}
        </div>
      </ProgressRing>
      <div className="mt-6 flex w-full gap-3">
        <Button size="xl" variant="secondary" block icon={<RotateCcw size={20} />} onClick={() => (setEndsAt(null), setPausedLeft(null))}>
          Réinitialiser
        </Button>
        {endsAt ? (
          <Button size="xl" block icon={<Pause size={20} />} onClick={() => (setPausedLeft(left), setEndsAt(null))}>
            Pause
          </Button>
        ) : (
          <Button size="xl" block icon={<Play size={20} />} onClick={start}>
            Démarrer
          </Button>
        )}
      </div>
      <SectionTitle>Durée</SectionTitle>
      <div className="flex w-full flex-wrap gap-2">
        {[30, 45, 60, 75, 90, 120, 180].map((d) => (
          <Chip key={d} selected={duration === d} onClick={() => (setDuration(d), setEndsAt(null), setPausedLeft(null))}>
            {d < 60 ? `${d} s` : d % 60 ? `${Math.floor(d / 60)} min ${d % 60}` : `${d / 60} min`}
          </Chip>
        ))}
      </div>
      <Card className="mt-4 w-full">
        <Stepper label="Personnalisée" value={duration} min={5} max={3600} step={5} suffix=" s" onChange={(v) => (setDuration(v), setEndsAt(null), setPausedLeft(null))} />
      </Card>
      <p className="mt-4 text-center text-sm text-muted">Sur iPhone, gardez l’application ouverte pour entendre le signal sonore : iOS ne permet pas aux applications web de sonner en arrière-plan.</p>
    </div>
  )
}
