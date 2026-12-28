import { DollarSign, Target, TrendingUp, AlertTriangle } from 'lucide-react'
import { useState } from 'react'
import { Area, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { money0, pnlColor, pct, ratio, signedMoney0 } from '../lib/format'
import { COLORS } from '../lib/theme'
import { trackRecordProjection, projectedEquityCurve, maxDrawdown } from '../lib/metrics'
import { useScope } from '../lib/useScope'

function StatCard({ title, value, subtitle, icon, tone }: {
  title: string
  value: React.ReactNode
  subtitle?: string
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>
  tone?: 'pos' | 'neg' | 'neutral'
}) {
  const Icon = icon
  const toneClass = tone === 'pos' ? 'text-pos' : tone === 'neg' ? 'text-neg' : 'text-ink'
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between">
        <div>
          <span className="eyebrow block mb-1">{title}</span>
          <div className={`num text-2xl font-bold tracking-tight ${toneClass}`}>{value}</div>
          {subtitle && <span className="text-xs text-muted mt-1 block">{subtitle}</span>}
        </div>
        <span className="text-muted"><Icon size={20} strokeWidth={1.75} /></span>
      </div>
    </div>
  )
}

export function TrackRecord() {
  const { scopeTrades, scopeAccounts, metrics } = useScope()
  const [targetProfit, setTargetProfit] = useState(0)
  const [maxTotalDrawdown, setMaxTotalDrawdown] = useState(0)
  const [monthsAhead, setMonthsAhead] = useState(6)

  const initialBalance = scopeAccounts.reduce((s, a) => s + a.initialBalance, 0)
  const currentPnl = metrics.totalPnl
  const mdd = maxDrawdown(scopeTrades)
  const projection = trackRecordProjection(scopeTrades, initialBalance, targetProfit, 0, maxTotalDrawdown)
  const equityProj = projectedEquityCurve(scopeTrades, initialBalance, monthsAhead)

  const targetReached = currentPnl >= targetProfit
  const ddPct = initialBalance > 0 ? (mdd / initialBalance) * 100 : 0

  // Account status for funded accounts
  const fundedAccounts = scopeAccounts.filter((a) => a.status === 'funded' || a.status === 'passed')
  const hasFunded = fundedAccounts.length > 0

  return (
    <section className="space-y-4">
      <div className="bento p-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold tracking-tight">Track Record y proyección</h2>
            <p className="text-sm text-muted">
              Rentabilidad esperada como trader y proyección para cuentas de fondeo. Basado en tu historial real.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {hasFunded && (
              <span className="pill bg-ink/5 text-ink border border-line text-[10px] font-semibold px-2 py-0.5">
                Cuenta(s) fondeada(s) detectada(s)
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Configuración de objetivos */}
      <section className="bento p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold">Objetivos de la cuenta</h3>
        </div>
        <div className="grid gap-4 sm:grid-cols-4">
          <div className="flex flex-col gap-1">
            <span className="label">Objetivo de beneficio ($)</span>
            <input
              className="input num"
              type="number"
              value={targetProfit}
              onChange={(e) => setTargetProfit(Number(e.target.value) || 0)}
              placeholder="Ej. 5000"
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="label">Drawdown máximo total ($)</span>
            <input
              className="input num"
              type="number"
              value={maxTotalDrawdown}
              onChange={(e) => setMaxTotalDrawdown(Number(e.target.value) || 0)}
              placeholder="Ej. 2000"
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="label">Meses de proyección</span>
            <select
              className="input"
              value={String(monthsAhead)}
              onChange={(e) => setMonthsAhead(Number(e.target.value))}
            >
              {[3, 6, 9, 12].map((m) => (
                <option key={m} value={String(m)}>{m} meses</option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <span className="label">Balance inicial ($)</span>
            <input
              className="input num"
              type="number"
              value={initialBalance}
              readOnly
            />
          </div>
        </div>
      </section>

      {/* Métricas clave del trader */}
      <div className="grid gap-4 md:grid-cols-4">
        <StatCard
          title="Expectancy por operación"
          value={signedMoney0(projection.expectancy)}
          subtitle="Media ganada/pérdida por trade"
          icon={DollarSign}
          tone={projection.expectancy >= 0 ? 'pos' : 'neg'}
        />
        <StatCard
          title="Expectancy en R"
          value={`${projection.expectancyR.toFixed(2)}R`}
          subtitle="R medio esperado por trade"
          icon={Target}
          tone={projection.expectancyR >= 0 ? 'pos' : 'neg'}
        />
        <StatCard
          title="Winrate"
          value={pct(projection.winrate)}
          subtitle={`${metrics.wins}G / ${metrics.losses}P`}
          icon={TrendingUp}
          tone={projection.winrate >= 50 ? 'pos' : 'neg'}
        />
        <StatCard
          title="Profit factor"
          value={ratio(projection.profitFactor)}
          subtitle="Gross profit / gross loss"
          icon={DollarSign}
          tone={projection.profitFactor !== null && projection.profitFactor > 1 ? 'pos' : 'neg'}
        />
      </div>

      {/* Proyección mensual */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="bento p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-bold tracking-tight">Rentabilidad mensual proyectada</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="card p-4">
              <span className="eyebrow block text-[10px] mb-1">Trades por día</span>
              <div className="num text-xl font-bold">{projection.tradesPerDay}</div>
            </div>
            <div className="card p-4">
              <span className="eyebrow block text-[10px] mb-1">P&L mensual proyectado</span>
              <div className={`num text-xl font-bold ${pnlColor(projection.projectedMonthlyPnl)}`}>
                {signedMoney0(projection.projectedMonthlyPnl)}
              </div>
            </div>
            <div className="card p-4">
              <span className="eyebrow block text-[10px] mb-1">Rentabilidad mensual %</span>
              <div className={`num text-xl font-bold ${pnlColor(projection.projectedMonthlyPct)}`}>
                {projection.projectedMonthlyPct >= 0 ? '+' : ''}{projection.projectedMonthlyPct}%
              </div>
            </div>
          </div>
        </section>

        <section className="bento p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-bold tracking-tight">Progreso hacia el objetivo</h2>
          </div>
          <div className="space-y-3">
            <div>
              <div className="flex justify-between text-sm text-muted mb-1">
                <span>Beneficio actual</span>
                <span className={`num font-semibold ${pnlColor(currentPnl)}`}>{signedMoney0(currentPnl)}</span>
              </div>
              <div className="h-2 rounded-full bg-bg overflow-hidden">
                <div
                  className="h-full bg-ink transition-all duration-500"
                  style={{ width: targetProfit > 0 ? Math.min(currentPnl / targetProfit, 1) * 100 : 0 }}
                />
              </div>
              <div className="flex justify-between text-xs text-muted mt-1">
                <span>{signedMoney0(currentPnl)} de {signedMoney0(targetProfit)}</span>
                <span>{targetProfit > 0 ? pct(Math.min(currentPnl / targetProfit, 1) * 100) : '—'}</span>
              </div>
            </div>
            {targetProfit > 0 && projection.tradesToTarget !== null && (
              <div className="card p-3 border-line">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted">Operaciones necesarias</span>
                  <span className="num font-semibold">{projection.tradesToTarget}</span>
                </div>
                <div className="flex items-center justify-between text-sm mt-1">
                  <span className="text-muted">Días estimados</span>
                  <span className="num font-semibold">{projection.daysToTarget}</span>
                </div>
                <div className="flex items-center justify-between text-sm mt-1">
                  <span className="text-muted">Fecha estimada</span>
                  <span className="num font-medium">
                    {projection.daysToTarget !== null
                      ? format(new Date(Date.now() + projection.daysToTarget * 86_400_000), 'dd/MM/yyyy', { locale: es })
                      : '—'}
                  </span>
                </div>
              </div>
            )}
          </div>
          {targetProfit > 0 && targetReached && (
            <div className="mt-3 p-3 rounded-xl bg-pos-soft border border-pos/30 text-pos text-sm">
              Objetivo alcanzado
            </div>
          )}
        </section>
      </div>

      {/* Riesgo de drawdown */}
      <section className="bento p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold tracking-tight">Análisis de riesgo</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-4">
          <div className="card p-4">
            <span className="eyebrow block text-[10px] mb-1">Drawdown máximo histórico</span>
            <div className={`num text-2xl font-bold text-neg`}>{money0(mdd)}</div>
            <span className="text-xs text-muted mt-1 block">{ddPct.toFixed(1)}% del balance inicial</span>
          </div>
          <div className="card p-4">
            <span className="eyebrow block text-[10px] mb-1">Riesgo de tocar el límite</span>
            <div className={`num text-2xl font-bold ${projection.riskOfDrawdown >= 80 ? 'text-neg' : 'text-pos'}`}>
              {projection.riskOfDrawdown}%
            </div>
            <span className="text-xs text-muted mt-1 block">MDD histórico vs límite total</span>
          </div>
          <div className="card p-4">
            <span className="eyebrow block text-[10px] mb-1">Payoff</span>
            <div className={`num text-2xl font-bold`}>{ratio(projection.payoff)}</div>
            <span className="text-xs text-muted mt-1 block">Ganancia media / Pérdida media</span>
          </div>
          <div className="card p-4">
            <span className="eyebrow block text-[10px] mb-1">Racha actual</span>
            <div className="num text-2xl font-bold">{metrics.wins + metrics.losses > 0 ? '—' : '—'}</div>
          </div>
        </div>
        {maxTotalDrawdown > 0 && projection.riskOfDrawdown >= 80 && (
          <div className="mt-3 p-3 rounded-xl bg-neg-soft border border-neg/30 text-neg text-sm">
            <AlertTriangle size={14} className="mr-1" /> Tu drawdown histórico está muy cerca del límite de la cuenta. Considera reducir el riesgo por operación.
          </div>
        )}
      </section>

      {/* Curva de equity proyectada */}
      <section className="bento p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold tracking-tight">Balance proyectado por mes</h2>
          <span className="num text-xs text-muted">{initialBalance > 0 ? `Balance inicial: ${money0(initialBalance)}` : 'Sin balance inicial'}</span>
        </div>
        {initialBalance <= 0 ? (
          <div className="flex h-64 items-center justify-center text-sm text-muted">
            Añade cuentas con saldo inicial para ver la proyección.
          </div>
        ) : (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={equityProj} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="projFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={COLORS.accent} stopOpacity={0.14} />
                    <stop offset="100%" stopColor={COLORS.accent} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: COLORS.muted }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={(v: number) => money0(v)} tick={{ fontSize: 11, fill: COLORS.muted }} axisLine={false} tickLine={false} width={60} />
                <Tooltip
                  formatter={((v: number | null | undefined) => [money0(Number(v ?? 0)), 'Balance proyectado']) as any}
                  labelFormatter={((v: string | number | null | undefined) => String(v ?? '')) as any}
                  contentStyle={{ borderRadius: 12, border: `1px solid ${COLORS.line}`, fontSize: 12, boxShadow: 'none' }}
                />
                <ReferenceLine y={initialBalance} stroke={COLORS.line} strokeDasharray="4 2" />
                <Line type="monotone" dataKey="projectedBalance" stroke={COLORS.accent} strokeWidth={2} dot={false} activeDot={{ r: 4, fill: COLORS.accent }} />
                <Area type="monotone" dataKey="projectedBalance" stroke={COLORS.accent} strokeWidth={1} fill="url(#projFill)" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {scopeTrades.length === 0 && (
        <div className="bento flex min-h-64 flex-col items-center justify-center text-sm text-muted">
          Aún no hay operaciones para generar un track record.
        </div>
      )}
    </section>
  )
}
