import { addDays, addMonths, format, startOfMonth, startOfWeek } from 'date-fns'
import type { Trade } from '../types'

export interface Metrics {
  count: number
  wins: number
  losses: number
  totalPnl: number
  winrate: number // 0..100
  grossProfit: number
  grossLoss: number // positivo
  profitFactor: number | null // null = sin pérdidas
  avgWin: number
  avgLoss: number // positivo
  payoff: number | null // avgWin / avgLoss
  avgWinnerRR: number // media de pnl/risk en ganadoras con riesgo > 0
}

export function computeMetrics(trades: Trade[]): Metrics {
  const wins = trades.filter((t) => t.pnl > 0)
  const losses = trades.filter((t) => t.pnl < 0)
  const grossProfit = wins.reduce((s, t) => s + t.pnl, 0)
  const grossLoss = Math.abs(losses.reduce((s, t) => s + t.pnl, 0))
  const avgWin = wins.length ? grossProfit / wins.length : 0
  const avgLoss = losses.length ? grossLoss / losses.length : 0
  const rrs = wins.filter((t) => t.riskDollars > 0).map((t) => t.pnl / t.riskDollars)
  return {
    count: trades.length,
    wins: wins.length,
    losses: losses.length,
    totalPnl: grossProfit - grossLoss,
    winrate: trades.length ? (wins.length / trades.length) * 100 : 0,
    grossProfit,
    grossLoss,
    profitFactor: grossLoss > 0 ? grossProfit / grossLoss : null,
    avgWin,
    avgLoss,
    payoff: avgLoss > 0 ? avgWin / avgLoss : null,
    avgWinnerRR: rrs.length ? rrs.reduce((s, r) => s + r, 0) / rrs.length : 0,
  }
}

export interface EquityPoint {
  t: number
  label: string
  pnl: number
  cumulative: number
}

/** P&L acumulado ordenado por fecha de cierre. */
export function equityCurve(trades: Trade[]): EquityPoint[] {
  const sorted = [...trades].sort((a, b) => a.closedAt.localeCompare(b.closedAt))
  let acc = 0
  return sorted.map((t) => {
    acc += t.pnl
    const d = new Date(t.closedAt)
    return { t: d.getTime(), label: format(d, 'dd/MM HH:mm'), pnl: t.pnl, cumulative: round2(acc) }
  })
}

export interface WeekSummary {
  weekStart: string // yyyy-MM-dd (lunes)
  label: string
  pnl: number
  count: number
  wins: number
  winrate: number
}

/** Últimas `weeks` semanas (lunes-domingo), incluyendo la actual y las vacías. */
export function weeklySummary(trades: Trade[], weeks = 6, now = new Date()): WeekSummary[] {
  const current = startOfWeek(now, { weekStartsOn: 1 })
  const result: WeekSummary[] = []
  for (let i = weeks - 1; i >= 0; i--) {
    const start = addDays(current, -7 * i)
    const end = addDays(start, 7)
    const inWeek = trades.filter((t) => {
      const d = new Date(t.closedAt)
      return d >= start && d < end
    })
    const m = computeMetrics(inWeek)
    result.push({
      weekStart: format(start, 'yyyy-MM-dd'),
      label: format(start, 'dd/MM'),
      pnl: round2(m.totalPnl),
      count: m.count,
      wins: m.wins,
      winrate: m.winrate,
    })
  }
  return result
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100
}

/** Agrupa operaciones por una clave (setup, session, symbol…) y calcula métricas por grupo. */
export function byGroup<K extends string | number | symbol>(
  trades: Trade[],
  keyOf: (t: Trade) => K,
): { key: K; metrics: Metrics }[] {
  const map = new Map<K, Trade[]>()
  for (const t of trades) {
    const k = keyOf(t)
    if (!map.has(k)) map.set(k, [])
    map.get(k)!.push(t)
  }
  return [...map.entries()]
    .map(([key, ts]) => ({ key, metrics: computeMetrics(ts) }))
    .sort((a, b) => b.metrics.totalPnl - a.metrics.totalPnl)
}

/** Curva de drawdown: para cada punto de la equity curve, el descenso desde el máximo previo. */
export function drawdownCurve(trades: Trade[]): { t: number; label: string; drawdown: number; peak: number }[] {
  const curve = equityCurve(trades)
  let peak = -Infinity
  return curve.map((p) => {
    peak = Math.max(peak, p.cumulative)
    return { t: p.t, label: p.label, drawdown: round2(peak - p.cumulative), peak: round2(peak) }
  })
}

/** Máximo drawdown en dólares. */
export function maxDrawdown(trades: Trade[]): number {
  const dd = drawdownCurve(trades)
  return dd.length ? Math.max(...dd.map((d) => d.drawdown)) : 0
}

/** Racha actual y máxima de ganadoras/perdedoras consecutivas (orden cronológico). */
export function streaks(trades: Trade[]): { current: number; currentType: 'win' | 'loss' | null; maxWin: number; maxLoss: number } {
  const sorted = [...trades].sort((a, b) => a.closedAt.localeCompare(b.closedAt))
  let cur = 0, maxWin = 0, maxLoss = 0
  let curType: 'win' | 'loss' | null = null
  for (const t of sorted) {
    const isWin = t.pnl > 0
    if (curType === null || (isWin && curType === 'win') || (!isWin && curType === 'loss')) {
      cur = (curType === (isWin ? 'win' : 'loss')) ? cur + 1 : 1
      curType = isWin ? 'win' : 'loss'
    } else {
      cur = 1
      curType = isWin ? 'win' : 'loss'
    }
    if (isWin) maxWin = Math.max(maxWin, cur)
    else maxLoss = Math.max(maxLoss, cur)
  }
  return { current: cur, currentType: sorted.length ? curType : null, maxWin, maxLoss }
}

/** P&L agregado por día de la semana (lunes=1 … domingo=7). */
export function byWeekday(trades: Trade[]): { weekday: number; label: string; pnl: number; count: number }[] {
  const map = new Map<number, { pnl: number; count: number }>()
  for (const t of trades) {
    const d = new Date(t.closedAt)
    const wd = d.getDay() === 0 ? 7 : d.getDay()
    if (!map.has(wd)) map.set(wd, { pnl: 0, count: 0 })
    const e = map.get(wd)!
    e.pnl += t.pnl
    e.count += 1
  }
  const labels: Record<number, string> = { 1: 'Lun', 2: 'Mar', 3: 'Mié', 4: 'Jue', 5: 'Vie', 6: 'Sáb', 7: 'Dom' }
  return [...map.entries()]
    .map(([weekday, v]) => ({ weekday, label: labels[weekday], pnl: round2(v.pnl), count: v.count }))
    .sort((a, b) => a.weekday - b.weekday)
}

/** Mejores y peores operaciones. */
export function bestWorst(trades: Trade[]): { best: Trade | null; worst: Trade | null } {
  if (trades.length === 0) return { best: null, worst: null }
  const best = [...trades].sort((a, b) => b.pnl - a.pnl)[0]
  const worst = [...trades].sort((a, b) => a.pnl - b.pnl)[0]
  return { best, worst }
}

/** Proyección de track record para cuentas de fondeo. */
export interface TrackRecordProjection {
  /** Expectancy media por operación (en $) */
  expectancy: number
  /** Expectancy media por operación (en R) */
  expectancyR: number
  /** Winrate actual (0-100) */
  winrate: number
  /** Profit factor */
  profitFactor: number | null
  /** Payoff (ganancia media / pérdida media) */
  payoff: number | null
  /** Trades por día (media) */
  tradesPerDay: number
  /** P&L mensual proyectado (basado en trades/day * expectancy) */
  projectedMonthlyPnl: number
  /** P&L mensual proyectado en % del balance inicial */
  projectedMonthlyPct: number
  /** Operaciones necesarias para alcanzar el objetivo */
  tradesToTarget: number | null
  /** Días estimados para alcanzar el objetivo (basado en trades/day) */
  daysToTarget: number | null
  /** Probabilidad estimada de tocar el drawdown máximo antes del objetivo (simplificada) */
  riskOfDrawdown: number
}

/**
 * Calcula una proyección de track record a partir de las operaciones y el balance inicial.
 * Útil para cuentas de fondeo: estima rentabilidad mensual y tiempo a objetivo.
 */
export function trackRecordProjection(
  trades: Trade[],
  initialBalance: number,
  targetProfit: number,
  _maxDailyLoss: number,
  maxTotalDrawdown: number,
  now = new Date(),
): TrackRecordProjection {
  const m = computeMetrics(trades)
  const expectancy = trades.length > 0 ? m.totalPnl / trades.length : 0
  const winRate = m.winrate / 100
  const expectancyR = m.avgWinnerRR > 0 ? winRate * m.avgWinnerRR - (1 - winRate) * 1 : 0

  // Trades por día basado en la historia
  const sorted = [...trades].sort((a, b) => a.closedAt.localeCompare(b.closedAt))
  const firstDate = sorted.length ? new Date(sorted[0].closedAt) : now
  const daysElapsed = Math.max(1, (now.getTime() - firstDate.getTime()) / 86_400_000)
  const tradesPerDay = sorted.length / daysElapsed

  const projectedMonthlyPnl = tradesPerDay * 30 * expectancy
  const projectedMonthlyPct = initialBalance > 0 ? (projectedMonthlyPnl / initialBalance) * 100 : 0

  const tradesToTarget = targetProfit > 0 && expectancy > 0 ? Math.ceil(targetProfit / expectancy) : null
  const daysToTarget = tradesToTarget !== null && tradesPerDay > 0 ? Math.ceil(tradesToTarget / tradesPerDay) : null

  // Riesgo simplificado de drawdown: cuánto representa el MDD histórico vs el límite permitido
  const mdd = maxDrawdown(trades)
  const riskOfDrawdown = maxTotalDrawdown > 0 ? Math.min((mdd / maxTotalDrawdown) * 100, 100) : 0

  return {
    expectancy: round2(expectancy),
    expectancyR: round2(expectancyR),
    winrate: m.winrate,
    profitFactor: m.profitFactor,
    payoff: m.payoff,
    tradesPerDay: round2(tradesPerDay),
    projectedMonthlyPnl: round2(projectedMonthlyPnl),
    projectedMonthlyPct: round2(projectedMonthlyPct),
    tradesToTarget,
    daysToTarget,
    riskOfDrawdown: round2(riskOfDrawdown),
  }
}

/** Proyección de balance futuro: para cada mes, el balance estimado. */
export function projectedEquityCurve(
  trades: Trade[],
  initialBalance: number,
  monthsAhead: number,
  now = new Date(),
): { month: string; projectedBalance: number; cumulativePnl: number }[] {
  const m = computeMetrics(trades)
  const expectancy = trades.length > 0 ? m.totalPnl / trades.length : 0
  const sorted = [...trades].sort((a, b) => a.closedAt.localeCompare(b.closedAt))
  const firstDate = sorted.length ? new Date(sorted[0].closedAt) : now
  const daysElapsed = Math.max(1, (now.getTime() - firstDate.getTime()) / 86_400_000)
  const tradesPerDay = sorted.length / daysElapsed
  const monthlyPnl = tradesPerDay * 30 * expectancy

  const result: { month: string; projectedBalance: number; cumulativePnl: number }[] = []
  let cumPnl = 0
  for (let i = 0; i <= monthsAhead; i++) {
    const d = addMonths(startOfMonth(now), i)
    result.push({
      month: format(d, 'MMM yy'),
      projectedBalance: round2(initialBalance + cumPnl),
      cumulativePnl: round2(cumPnl),
    })
    cumPnl += monthlyPnl
  }
  return result
}
