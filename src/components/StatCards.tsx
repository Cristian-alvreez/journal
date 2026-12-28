import { Eye, EyeOff } from 'lucide-react'
import { money0, pct, ratio } from '../lib/format'
import { COLORS } from '../lib/theme'
import { useUI } from '../lib/ui'
import { useScope } from '../lib/useScope'

function Card({ title, badge, children }: { title: string; badge?: string; children: React.ReactNode }) {
  return (
    <div className="bento flex flex-col">
      <div className="mb-4 flex items-center justify-between gap-2">
        <span className="eyebrow">{title}</span>
        {badge && <span className="num rounded-full border border-line bg-white px-2 py-0.5 text-[11px] font-medium">{badge}</span>}
      </div>
      {children}
    </div>
  )
}

/** Anillo de marcas (tick marks) con la proporción de aciertos rellena. */
function TickRing({ value }: { value: number }) {
  const n = 48, size = 150, c = size / 2
  const filled = Math.round((value / 100) * n)
  return (
    <div className="relative mx-auto" style={{ width: size, height: size }} role="img" aria-label={`Acierto ${pct(value)}`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {Array.from({ length: n }, (_, i) => {
          const a = (i / n) * 2 * Math.PI - Math.PI / 2
          return (
            <line
              key={i} x1={c + Math.cos(a) * 58} y1={c + Math.sin(a) * 58} x2={c + Math.cos(a) * 70} y2={c + Math.sin(a) * 70}
              stroke={i < filled ? COLORS.ink : COLORS.line} strokeWidth="3" strokeLinecap="round"
            />
          )
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="num text-3xl font-bold tracking-tight">{pct(value)}</span>
        <span className="text-xs text-muted">acierto</span>
      </div>
    </div>
  )
}

export function StatCards() {
  const { metrics: m } = useScope()
  const { hideMoney, toggleHideMoney } = useUI()
  const rrPos = Math.min(m.avgWinnerRR / 3, 1) * 100
  const maxAvg = Math.max(m.avgWin, m.avgLoss, 1)
  const total = m.wins + m.losses

  return (
    <section>
      <div className="mb-3 flex items-center justify-between px-1">
        <h2 className="eyebrow">Rendimiento</h2>
        <button
          onClick={toggleHideMoney} aria-pressed={hideMoney}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1 text-xs font-medium text-muted hover:text-ink"
        >
          {hideMoney ? <EyeOff size={13} /> : <Eye size={13} />} Ocultar P&amp;L
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card title="RR medio ganador" badge={`Profit factor ${ratio(m.profitFactor)}`}>
          <div className="num text-5xl font-bold tracking-tight">{m.avgWinnerRR.toFixed(2)}R</div>
          <div className="mt-auto pt-8">
            <div className="relative h-2 rounded-full bg-bg">
              <div className="absolute inset-y-0 left-0 rounded-full bg-ink" style={{ width: `${rrPos}%` }} />
              <div className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink bg-white" style={{ left: `${rrPos}%` }} />
            </div>
            <div className="num mt-2 flex justify-between text-[11px] text-muted"><span>0</span><span>1R</span><span>2R</span><span>3R</span></div>
          </div>
        </Card>

        <Card title="Acierto">
          <TickRing value={m.winrate} />
          <div className="mt-5">
            <div className="flex h-2 overflow-hidden rounded-full bg-bg">
              {total > 0 && <div className="bg-ink" style={{ width: `${(m.wins / total) * 100}%` }} />}
              {total > 0 && <div className="bg-soft" style={{ width: `${(m.losses / total) * 100}%` }} />}
            </div>
            <div className="num mt-2 flex justify-between text-xs font-medium"><span>{m.wins}G</span><span className="text-muted">{m.losses}P</span></div>
          </div>
        </Card>

        <Card title="Ganancia / pérdida media" badge={m.payoff === null ? '∞ : 1' : `${m.payoff.toFixed(1)} : 1`}>
          <div className="mt-2 space-y-5">
            <div>
              <div className="mb-1.5 flex items-baseline justify-between text-xs text-muted"><span>Ganancia media</span><span className="num money text-sm font-semibold text-ink">{money0(m.avgWin)}</span></div>
              <div className="h-4 rounded-full bg-bg"><div className="h-full rounded-full bg-ink" style={{ width: `${(m.avgWin / maxAvg) * 100}%` }} /></div>
            </div>
            <div>
              <div className="mb-1.5 flex items-baseline justify-between text-xs text-muted"><span>Pérdida media</span><span className="num money text-sm font-semibold text-ink">{money0(m.avgLoss)}</span></div>
              <div className="h-4 rounded-full bg-bg"><div className="h-full rounded-full bg-soft" style={{ width: `${(m.avgLoss / maxAvg) * 100}%` }} /></div>
            </div>
          </div>
        </Card>
      </div>
    </section>
  )
}
