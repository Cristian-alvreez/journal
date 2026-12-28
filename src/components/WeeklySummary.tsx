import { pct, pnlColor, signedMoney0 } from '../lib/format'
import { useScope } from '../lib/useScope'

/** Columnas verticales tipo cápsula: altura ∝ |P&L semanal|; oscura si gana, gris si pierde. */
export function WeeklySummary() {
  const { weeks } = useScope()
  const current = weeks.at(-1)
  const max = Math.max(...weeks.map((w) => Math.abs(w.pnl)), 1)

  return (
    <section className="bento flex flex-col">
      <h2 className="eyebrow mb-4">Resumen semanal</h2>
      <ul className="flex flex-1 items-end justify-between gap-2" style={{ minHeight: 190 }}>
        {weeks.map((w, i) => {
          const h = w.count === 0 ? 4 : Math.max((Math.abs(w.pnl) / max) * 100, 8)
          const isCurrent = i === weeks.length - 1
          return (
            <li key={w.weekStart} className="flex h-full min-w-0 flex-1 flex-col items-center gap-1.5" title={`Semana del ${w.label} · ${w.count} ops`}>
              <span className={`num money text-[10px] font-semibold ${pnlColor(w.pnl)}`}>{w.count ? signedMoney0(w.pnl) : '—'}</span>
              <div className="flex w-full flex-1 items-end rounded-full bg-bg p-0.5">
                <div className={`w-full rounded-full ${w.pnl >= 0 ? 'bg-ink' : 'bg-soft'}`} style={{ height: `${h}%` }} />
              </div>
              <span className={`num text-[10px] ${isCurrent ? 'font-bold text-ink' : 'text-muted'}`}>{w.label}</span>
            </li>
          )
        })}
      </ul>
      {current && (
        <div className="num mt-4 flex items-center justify-between border-t border-line pt-3 text-xs">
          <span className="text-muted">Esta semana · {current.count} ops · {pct(current.winrate)}</span>
          <span className={`money font-semibold ${pnlColor(current.pnl)}`}>{signedMoney0(current.pnl)}</span>
        </div>
      )}
    </section>
  )
}
