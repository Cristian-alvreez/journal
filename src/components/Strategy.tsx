import { Activity, BarChart3, BookOpen, Target } from 'lucide-react'
import { pct, ratio, signedMoney0 } from '../lib/format'
import { byGroup, computeMetrics } from '../lib/metrics'
import { useScope } from '../lib/useScope'

function MetricCard({ title, value, subtitle, icon }: { title: string; value: React.ReactNode; subtitle?: string; icon: React.ComponentType<{ size?: number; strokeWidth?: number }> }) {
  const Icon = icon
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between">
        <div>
          <span className="eyebrow">{title}</span>
          <div className="text-2xl font-bold tracking-tight">{value}</div>
          {subtitle && <span className="text-xs text-muted">{subtitle}</span>}
        </div>
        <span className="text-muted"><Icon size={20} strokeWidth={1.75} /></span>
      </div>
    </div>
  )
}

function breakdownRows<T extends string | number | symbol>(
  title: string,
  items: { key: T; metrics: import('../lib/metrics').Metrics }[],
  formatKey: (k: T) => string,
) {
  return (
    <section className="bento p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-bold tracking-tight">{title}</h2>
        <span className="num text-xs text-muted">{items.length} {items.length === 1 ? 'grupo' : 'grupos'}</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="text-left text-xs text-muted border-b border-line">
              <th className="pb-3 pr-4 w-48">Grupo</th>
              <th className="pb-3 pr-4 text-center">Ops</th>
              <th className="pb-3 pr-4 text-center">Winrate</th>
              <th className="pb-3 pr-4 text-right">P&L total</th>
              <th className="pb-3 pr-4 text-center">Profit factor</th>
              <th className="pb-3 pr-4 text-center">Edge medio</th>
              <th className="pb-3 pr-4 text-center">RR med. ganador</th>
            </tr>
          </thead>
          <tbody>
            {items.map(({ key, metrics: m }) => (
              <tr key={String(key)} className="border-b border-line hover:bg-bg/50 transition-colors">
                <td className="pb-3 pr-4 font-medium truncate max-w-[200px]">{formatKey(key)}</td>
                <td className="pb-3 pr-4 num text-center">{m.count}</td>
                <td className="pb-3 pr-4 num text-center">{pct(m.winrate)}</td>
                <td className={`pb-3 pr-4 num text-right font-semibold ${m.totalPnl >= 0 ? 'text-pos' : 'text-neg'}`}>
                  {signedMoney0(m.totalPnl)}
                </td>
                <td className="pb-3 pr-4 num text-center">{ratio(m.profitFactor)}</td>
                <td className="pb-3 pr-4 num text-center">
                  {m.count > 0 ? ((m.totalPnl / m.count) > 0 ? '+' : '') + (m.totalPnl / m.count).toFixed(2) : '—'}
                </td>
                <td className="pb-3 pr-4 num text-center">{m.avgWinnerRR.toFixed(2)}R</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export function Strategy() {
  const { scopeTrades } = useScope()
  const all = computeMetrics(scopeTrades)
  const bySetup = byGroup(scopeTrades, (t) => t.setup || 'Sin setup')
  const bySession = byGroup(scopeTrades, (t) => t.session || 'Sin sesión')
  const bySymbol = byGroup(scopeTrades, (t) => t.symbol)

  return (
    <section className="space-y-4">
      <div className="bento p-4">
        <h2 className="text-lg font-bold tracking-tight">Estrategia — Candle Range Theory</h2>
        <p className="text-sm text-muted mt-1">
          Rendimiento por setup, sesión y símbolo. Solo se muestran grupos con operaciones registradas.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <MetricCard title="Operaciones totales" value={all.count} icon={Activity} />
        <MetricCard title="Winrate" value={pct(all.winrate)} subtitle={`${all.wins}G / ${all.losses}P`} icon={Target} />
        <MetricCard title="Profit factor" value={ratio(all.profitFactor)} icon={BarChart3} />
        <MetricCard title="P&L total" value={signedMoney0(all.totalPnl)} icon={BookOpen} />
      </div>

      {bySetup.length > 0 && breakdownRows('Por setup (playbook)', bySetup, (k) => String(k))}
      {bySession.length > 0 && breakdownRows('Por sesión', bySession, (k) => String(k))}
      {bySymbol.length > 0 && breakdownRows('Por símbolo', bySymbol, (k) => String(k))}

      {scopeTrades.length === 0 && (
        <div className="bento flex min-h-64 flex-col items-center justify-center text-sm text-muted">
          Aún no hay operaciones para analizar la estrategia.
        </div>
      )}
    </section>
  )
}
