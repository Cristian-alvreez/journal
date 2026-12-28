import { BarChart, Bar, Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { money0, pnlColor, ratio, signedMoney0 } from '../lib/format'
import { COLORS } from '../lib/theme'
import { bestWorst, byWeekday, drawdownCurve, maxDrawdown, streaks } from '../lib/metrics'
import { useScope } from '../lib/useScope'

function MetricCard({ title, value, subtitle }: { title: string; value: React.ReactNode; subtitle?: string }) {
  return (
    <div className="card p-4">
      <span className="eyebrow block mb-1">{title}</span>
      <div className="text-2xl font-bold tracking-tight">{value}</div>
      {subtitle && <span className="text-xs text-muted mt-1 block">{subtitle}</span>}
    </div>
  )
}

export function Analysis() {
  const { scopeTrades, metrics, curve } = useScope()
  const dd = drawdownCurve(scopeTrades)
  const maxDd = maxDrawdown(scopeTrades)
  const { current, currentType, maxWin, maxLoss } = streaks(scopeTrades)
  const weekdays = byWeekday(scopeTrades)
  const { best, worst } = bestWorst(scopeTrades)

  const last = curve.at(-1)
  const finalEquity = last ? last.cumulative : 0
  const ddPct = finalEquity + maxDd > 0 ? (maxDd / (finalEquity + maxDd)) * 100 : 0

  return (
    <section className="space-y-4">
      <div className="bento p-4">
        <h2 className="text-lg font-bold tracking-tight">Análisis de rendimiento</h2>
        <p className="text-sm text-muted mt-1">
          Métricas avanzadas, drawdown y desglose temporal. Todo calculado a partir de las operaciones del alcance actual.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <MetricCard title="Drawdown máximo" value={money0(maxDd)} subtitle={`${ddPct.toFixed(1)}% del pico`} />
        <MetricCard title="Racha actual" value={current} subtitle={currentType === 'win' ? `${current} ganadoras` : currentType === 'loss' ? `${current} perdedoras` : 'Sin operaciones'} />
        <MetricCard title="Racha máx. ganadora" value={maxWin} />
        <MetricCard title="Racha máx. perdedora" value={maxLoss} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="bento p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-bold tracking-tight">Drawdown</h2>
            <span className="num text-xs text-muted">{scopeTrades.length} operaciones</span>
          </div>
          {scopeTrades.length === 0 ? (
            <div className="flex h-64 items-center justify-center text-sm text-muted">Aún no hay operaciones.</div>
          ) : (
            <div className="money h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dd} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="ddFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={COLORS.neg} stopOpacity={0.14} />
                      <stop offset="100%" stopColor={COLORS.neg} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="t" type="number" scale="time" domain={['dataMin', 'dataMax']}
                    tickFormatter={(v: number) => format(v, 'dd/MM')} tick={{ fontSize: 11, fill: COLORS.muted }}
                    axisLine={false} tickLine={false} minTickGap={32} />
                  <YAxis tickFormatter={(v: number) => money0(v)} tick={{ fontSize: 11, fill: COLORS.muted }} axisLine={false} tickLine={false} width={60} />
                  <Tooltip
                    formatter={((v: number | null | undefined) => [money0(Number(v ?? 0)), 'Drawdown']) as any}
                    labelFormatter={((v: number | null | undefined) => format(Number(v ?? 0), 'dd/MM/yyyy HH:mm')) as any}
                    contentStyle={{ borderRadius: 12, border: `1px solid ${COLORS.line}`, fontSize: 12, boxShadow: 'none' }}
                  />
                  <Area type="monotone" dataKey="drawdown" stroke={COLORS.neg} strokeWidth={2} fill="url(#ddFill)" dot={false} activeDot={{ r: 4, fill: COLORS.neg }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="bento p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-bold tracking-tight">P&L por día de la semana</h2>
            <span className="num text-xs text-muted">{weekdays.length} días con actividad</span>
          </div>
          {weekdays.length === 0 ? (
            <div className="flex h-64 items-center justify-center text-sm text-muted">Aún no hay operaciones.</div>
          ) : (
            <div className="money h-64 flex flex-col">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weekdays} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: COLORS.muted }} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={(v: number) => money0(v)} tick={{ fontSize: 11, fill: COLORS.muted }} axisLine={false} tickLine={false} width={60} />
                  <Tooltip
                    formatter={((v: number | null | undefined) => [signedMoney0(Number(v ?? 0)), 'P&L']) as any}
                    labelFormatter={((v: string | number | null | undefined) => String(v ?? '')) as any}
                    contentStyle={{ borderRadius: 12, border: `1px solid ${COLORS.line}`, fontSize: 12, boxShadow: 'none' }}
                  />
                  <Bar dataKey="pnl" fill={COLORS.ink} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      <div className="bento p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold tracking-tight">Mejor y peor operación</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className={`card p-4 border ${best ? 'border-pos/50' : 'border-line'}`}>
            <span className="eyebrow block mb-1">Mejor operación</span>
            {best ? (
              <div className="space-y-1">
                <div className={`num text-lg font-semibold ${pnlColor(best.pnl)}`}>{signedMoney0(best.pnl)}</div>
                <div className="text-xs text-muted">{best.symbol} · {best.setup || '—'} · {best.session || '—'}</div>
                <div className="text-xs text-muted">{format(new Date(best.closedAt), 'dd/MM/yyyy HH:mm', { locale: es })}</div>
              </div>
            ) : (
              <span className="text-sm text-muted">—</span>
            )}
          </div>
          <div className={`card p-4 border ${worst ? 'border-neg/50' : 'border-line'}`}>
            <span className="eyebrow block mb-1">Peor operación</span>
            {worst ? (
              <div className="space-y-1">
                <div className={`num text-lg font-semibold ${pnlColor(worst.pnl)}`}>{signedMoney0(worst.pnl)}</div>
                <div className="text-xs text-muted">{worst.symbol} · {worst.setup || '—'} · {worst.session || '—'}</div>
                <div className="text-xs text-muted">{format(new Date(worst.closedAt), 'dd/MM/yyyy HH:mm', { locale: es })}</div>
              </div>
            ) : (
              <span className="text-sm text-muted">—</span>
            )}
          </div>
        </div>
      </div>

      <div className="bento p-4">
        <h2 className="text-lg font-bold tracking-tight mb-3">Resumen general</h2>
        <div className="grid gap-4 md:grid-cols-4">
          <div className="flex items-baseline gap-1">
            <span className="num text-3xl font-bold tracking-tight">{signedMoney0(metrics.totalPnl)}</span>
            <span className={`text-xs font-medium ${pnlColor(metrics.totalPnl)}`}>
              {metrics.totalPnl >= 0 ? '+' : ''}{metrics.totalPnl}
            </span>
          </div>
          <div className="flex items-baseline gap-1">
            <span className="num text-3xl font-bold tracking-tight">{metrics.winrate.toFixed(1)}%</span>
            <span className="text-xs text-muted">winrate</span>
          </div>
          <div className="flex items-baseline gap-1">
            <span className="num text-3xl font-bold tracking-tight">{ratio(metrics.profitFactor)}</span>
            <span className="text-xs text-muted">profit factor</span>
          </div>
          <div className="flex items-baseline gap-1">
            <span className="num text-3xl font-bold tracking-tight">{metrics.avgWinnerRR.toFixed(2)}R</span>
            <span className="text-xs text-muted">RR medio ganador</span>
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
