import { BarChart, Bar, Tooltip, ResponsiveContainer, XAxis, YAxis } from 'recharts'
import { format, startOfMonth, endOfMonth, eachMonthOfInterval, subMonths } from 'date-fns'
import { es } from 'date-fns/locale'
import { money0, pnlColor, signedMoney0 } from '../lib/format'
import { COLORS } from '../lib/theme'
import { bestWorst, maxDrawdown, streaks } from '../lib/metrics'
import { useScope } from '../lib/useScope'

export function AdvancedAnalytics() {
  const { scopeTrades, metrics } = useScope()
  const maxDd = maxDrawdown(scopeTrades)
  const { current, currentType, maxWin, maxLoss } = streaks(scopeTrades)
  const { best, worst } = bestWorst(scopeTrades)

  // Expectancy
  const expectancy = metrics.count > 0 ? metrics.totalPnl / metrics.count : 0

  // R-multiple distribution
  const rMultiples = scopeTrades.filter((t) => t.riskDollars > 0).map((t) => t.pnl / t.riskDollars)
  const rBins = [
    { label: '< -2R', min: -Infinity, max: -2 },
    { label: '-2R a -1R', min: -2, max: -1 },
    { label: '-1R a 0', min: -1, max: 0 },
    { label: '0 a 1R', min: 0, max: 1 },
    { label: '1R a 2R', min: 1, max: 2 },
    { label: '> 2R', min: 2, max: Infinity },
  ] as const
  const rDistribution = rBins.map((b) => ({
    ...b,
    count: rMultiples.filter((r) => r >= b.min && r < b.max).length,
  }))

  // Monthly returns (últimos 12 meses)
  const months = eachMonthOfInterval({
    start: subMonths(new Date(), 11),
    end: new Date(),
  })
  const monthlyPnL = months.map((m) => {
    const monthStart = startOfMonth(m)
    const monthEnd = endOfMonth(m)
    const monthTrades = scopeTrades.filter((t) => {
      const d = new Date(t.closedAt)
      return d >= monthStart && d <= monthEnd
    })
    return { month: format(m, 'MMM yy', { locale: es }), pnl: monthTrades.reduce((s, t) => s + t.pnl, 0), count: monthTrades.length }
  })

  return (
    <section className="space-y-4">
      <div className="bento p-4">
        <h2 className="text-lg font-bold tracking-tight">Analítica avanzada</h2>
        <p className="text-sm text-muted mt-1">
          Expectancy, distribución de R-múltiples, rentabilidad mensual y métricas de riesgo.
        </p>
      </div>

      {/* Key metrics */}
      <div className="grid gap-4 md:grid-cols-4">
        <div className="card p-4">
          <span className="eyebrow block mb-1">Expectancy por operación</span>
          <div className={`num text-2xl font-bold ${expectancy >= 0 ? 'text-pos' : 'text-neg'}`}>
            {signedMoney0(expectancy)}
          </div>
          <span className="text-xs text-muted mt-1 block">Media ganada/pérdida por trade</span>
        </div>
        <div className="card p-4">
          <span className="eyebrow block mb-1">Drawdown máximo</span>
          <div className={`num text-2xl font-bold text-neg`}>{money0(maxDd)}</div>
          <span className="text-xs text-muted mt-1 block">Peor descenso desde un pico</span>
        </div>
        <div className="card p-4">
          <span className="eyebrow block mb-1">Racha actual</span>
          <div className={`num text-2xl font-bold ${currentType === 'win' ? 'text-pos' : currentType === 'loss' ? 'text-neg' : 'text-muted'}`}>
            {current} {currentType === 'win' ? 'G' : currentType === 'loss' ? 'P' : '—'}
          </div>
          <span className="text-xs text-muted mt-1 block">Máx. ganadora {maxWin} · Máx. perdedora {maxLoss}</span>
        </div>
        <div className="card p-4">
          <span className="eyebrow block mb-1">Profit factor</span>
          <div className={`num text-2xl font-bold`}>{metrics.profitFactor?.toFixed(2) ?? '∞'}</div>
          <span className="text-xs text-muted mt-1 block">Gross profit / gross loss</span>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* R-multiple distribution */}
        <section className="bento p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-bold tracking-tight">Distribución de R-múltiples</h2>
            <span className="num text-xs text-muted">{rMultiples.length} operaciones con riesgo</span>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rDistribution} margin={{ top: 20, right: 20, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="rGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={COLORS.ink} stopOpacity={0.8} />
                    <stop offset="100%" stopColor={COLORS.ink} stopOpacity={0.4} />
                  </linearGradient>
                </defs>
                <Tooltip
                  formatter={((v: number | null | undefined) => [`${v ?? 0} ops`, 'R-múltiples']) as any}
                  contentStyle={{ borderRadius: 12, border: `1px solid ${COLORS.line}`, fontSize: 12 }}
                />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: COLORS.muted }} axisLine={false} tickLine={false} />
                <YAxis hide tick={{ fontSize: 11, fill: COLORS.muted }} />
                <Bar dataKey="count" fill={COLORS.ink} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 grid gap-1 sm:grid-cols-3 text-xs">
            {rDistribution.map((b) => (
              <div key={b.label} className="flex items-center justify-between">
                <span className="text-muted">{b.label}</span>
                <span className="num font-medium">{b.count}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Monthly heatmap */}
        <section className="bento p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-bold tracking-tight">Rentabilidad mensual (12 meses)</h2>
            <span className="num text-xs text-muted">{monthlyPnL.length} meses</span>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyPnL} margin={{ top: 20, right: 20, left: 30, bottom: 0 }}>
                <Tooltip
                  formatter={((v: number | null | undefined) => [signedMoney0(Number(v ?? 0)), 'P&L mensual']) as any}
                  labelFormatter={((v: string | number | null | undefined) => String(v ?? '')) as any}
                  contentStyle={{ borderRadius: 12, border: `1px solid ${COLORS.line}`, fontSize: 12 }}
                />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: COLORS.muted }} axisLine={false} tickLine={false} />
                <YAxis hide tick={{ fontSize: 11, fill: COLORS.muted }} />
                <Bar dataKey="pnl" radius={[4, 4, 0, 0]} fill={COLORS.ink} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Mejor / peor / rachas */}
      <div className="bento p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold tracking-tight">Extremos y rachas</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-4">
          <div className={`card p-4 border ${best ? 'border-pos/50' : 'border-line'}`}>
            <span className="eyebrow block text-[10px] mb-2">Mejor operación</span>
            {best ? (
              <div className="space-y-1">
                <div className={`num text-lg font-semibold ${pnlColor(best.pnl)}`}>{signedMoney0(best.pnl)}</div>
                <div className="text-xs text-muted">{best.symbol} · {best.setup || '—'}</div>
                <div className="text-xs text-muted">{format(new Date(best.closedAt), 'dd/MM/yyyy', { locale: es })}</div>
              </div>
            ) : (
              <span className="text-sm text-muted">—</span>
            )}
          </div>
          <div className={`card p-4 border ${worst ? 'border-neg/50' : 'border-line'}`}>
            <span className="eyebrow block text-[10px] mb-2">Peor operación</span>
            {worst ? (
              <div className="space-y-1">
                <div className={`num text-lg font-semibold ${pnlColor(worst.pnl)}`}>{signedMoney0(worst.pnl)}</div>
                <div className="text-xs text-muted">{worst.symbol} · {worst.setup || '—'}</div>
                <div className="text-xs text-muted">{format(new Date(worst.closedAt), 'dd/MM/yyyy', { locale: es })}</div>
              </div>
            ) : (
              <span className="text-sm text-muted">—</span>
            )}
          </div>
          <div className="card p-4">
            <span className="eyebrow block text-[10px] mb-2">Racha ganadora máx.</span>
            <div className="num text-2xl font-bold text-pos">{maxWin}</div>
          </div>
          <div className="card p-4">
            <span className="eyebrow block text-[10px] mb-2">Racha perdedora máx.</span>
            <div className="num text-2xl font-bold text-neg">{maxLoss}</div>
          </div>
        </div>
      </div>

      {scopeTrades.length === 0 && (
        <div className="bento flex min-h-64 flex-col items-center justify-center text-sm text-muted">
          Aún no hay operaciones para analizar.
        </div>
      )}
    </section>
  )
}
