import { format } from 'date-fns'
import { Area, AreaChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { money0, signedMoney } from '../lib/format'
import { COLORS } from '../lib/theme'
import { useScope } from '../lib/useScope'

export function PnLChart() {
  const { curve } = useScope()

  return (
    <section className="bento">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="eyebrow">P&amp;L acumulado</h2>
        <span className="num text-xs text-muted">{curve.length} operaciones</span>
      </div>
      {curve.length === 0 ? (
        <div className="flex h-64 items-center justify-center text-sm text-muted">Aún no hay operaciones.</div>
      ) : (
        <div className="money h-64">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={curve} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="pnlFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={COLORS.ink} stopOpacity={0.14} />
                  <stop offset="100%" stopColor={COLORS.ink} stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis
                dataKey="t" type="number" scale="time" domain={['dataMin', 'dataMax']}
                tickFormatter={(v: number) => format(v, 'dd/MM')} tick={{ fontSize: 11, fill: COLORS.muted }}
                axisLine={false} tickLine={false} minTickGap={32}
              />
              <YAxis tickFormatter={(v: number) => money0(v)} tick={{ fontSize: 11, fill: COLORS.muted }} axisLine={false} tickLine={false} width={60} />
              <ReferenceLine y={0} stroke={COLORS.line} />
              <Tooltip
                formatter={(v) => [signedMoney(Number(v)), 'Acumulado']}
                labelFormatter={(v) => format(Number(v), 'dd/MM/yyyy HH:mm')}
                contentStyle={{ borderRadius: 12, border: `1px solid ${COLORS.line}`, fontSize: 12, boxShadow: 'none' }}
              />
              <Area type="monotone" dataKey="cumulative" stroke={COLORS.ink} strokeWidth={2} fill="url(#pnlFill)" dot={false} activeDot={{ r: 4, fill: COLORS.ink }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  )
}
