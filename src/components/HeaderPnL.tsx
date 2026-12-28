import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { ArrowDownRight, ArrowRight, ArrowUpRight } from 'lucide-react'
import { pnlColor, signedMoney0, signedPct } from '../lib/format'
import { useScope } from '../lib/useScope'
import { useUI } from '../lib/ui'

export function HeaderPnL() {
  const { metrics, pnl7Pct, scopeAccounts } = useScope()
  const openSection = useUI((s) => s.openSection)
  const { totalPnl, wins, losses } = metrics
  const today = format(new Date(), "EEEE d 'de' MMMM", { locale: es })
  const Arrow = pnl7Pct > 0 ? ArrowUpRight : pnl7Pct < 0 ? ArrowDownRight : ArrowRight

  function goToChecklist() {
    openSection('checklist')
    requestAnimationFrame(() => document.getElementById('checklist')?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
  }

  return (
    <section className="bento">
      <div className="flex items-baseline gap-2">
        <h1 className="text-lg font-bold tracking-tight">Panel</h1>
        <span className="text-sm capitalize text-muted">{today}</span>
      </div>

      <div className="px-2 py-8 text-center sm:py-10">
        <div className="eyebrow mb-2">
          P&amp;L total · {scopeAccounts.length === 1 ? scopeAccounts[0].name : `${scopeAccounts.length} cuentas`}
        </div>
        <div className={`num money text-5xl font-bold tracking-tight sm:text-6xl ${pnlColor(totalPnl)}`}>
          {signedMoney0(totalPnl)}
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <span className="pill num bg-accent/10 text-accent">
            <Arrow size={14} /> {signedPct(pnl7Pct)} en 7 días
          </span>
          <span className="pill num bg-bg text-ink" aria-label={`${wins} ganadas, ${losses} perdidas`}>
            {wins}G / {losses}P
          </span>
          <button className="pill cursor-pointer bg-ink text-white hover:bg-ink/90" onClick={goToChecklist}>
            Empezar el plan de premercado <ArrowRight size={14} />
          </button>
        </div>
      </div>
    </section>
  )
}
