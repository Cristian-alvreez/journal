import { describe, expect, it } from 'vitest'
import type { Trade } from '../types'
import { bestWorst, byGroup, byWeekday, computeMetrics, drawdownCurve, equityCurve, maxDrawdown, projectedEquityCurve, streaks, trackRecordProjection, weeklySummary } from './metrics'

const t = (pnl: number, riskDollars: number, closedAt = '2026-12-14T15:00:00Z'): Trade => ({
  id: String(Math.random()),
  accountId: 'a',
  symbol: 'MNQ',
  setup: 'ORB',
  session: 'NY',
  pnl,
  riskDollars,
  closedAt,
})

describe('computeMetrics', () => {
  it('devuelve ceros con lista vacía', () => {
    const m = computeMetrics([])
    expect(m.count).toBe(0)
    expect(m.totalPnl).toBe(0)
    expect(m.winrate).toBe(0)
    expect(m.profitFactor).toBeNull()
    expect(m.payoff).toBeNull()
  })

  it('calcula winrate, profit factor, medias y payoff', () => {
    const m = computeMetrics([t(200, 100), t(100, 100), t(-100, 100), t(-50, 100)])
    expect(m.wins).toBe(2)
    expect(m.losses).toBe(2)
    expect(m.totalPnl).toBe(150)
    expect(m.winrate).toBe(50)
    expect(m.profitFactor).toBe(2) // 300 / 150
    expect(m.avgWin).toBe(150)
    expect(m.avgLoss).toBe(75)
    expect(m.payoff).toBe(2)
    expect(m.avgWinnerRR).toBe(1.5) // (2 + 1) / 2
  })

  it('profit factor es null sin pérdidas y breakeven no cuenta como G ni P', () => {
    const m = computeMetrics([t(100, 50), t(0, 50)])
    expect(m.profitFactor).toBeNull()
    expect(m.wins).toBe(1)
    expect(m.losses).toBe(0)
    expect(m.winrate).toBe(50)
  })

  it('ignora riesgo 0 al calcular RR', () => {
    expect(computeMetrics([t(100, 0)]).avgWinnerRR).toBe(0)
  })
})

describe('equityCurve', () => {
  it('acumula en orden cronológico', () => {
    const curve = equityCurve([
      t(-50, 1, '2026-12-02T10:00:00Z'),
      t(100, 1, '2026-12-01T10:00:00Z'),
    ])
    expect(curve.map((p) => p.cumulative)).toEqual([100, 50])
  })
})

describe('weeklySummary', () => {
  it('agrupa por semana (lunes) y rellena semanas vacías', () => {
    const now = new Date('2026-12-17T12:00:00')
    const w = weeklySummary([t(100, 50, '2026-12-15T12:00:00')], 3, now)
    expect(w).toHaveLength(3)
    expect(w[2].pnl).toBe(100)
    expect(w[2].count).toBe(1)
    expect(w[0].count).toBe(0)
  })
})

describe('byGroup', () => {
  const trades = [
    t(100, 50, '2026-12-01T10:00:00Z'),
    { ...t(200, 50, '2026-12-02T10:00:00Z'), setup: 'CRT Continuation' },
    { ...t(-100, 50, '2026-12-03T10:00:00Z'), setup: 'CRT Reversal' },
    { ...t(50, 50, '2026-12-04T10:00:00Z'), setup: 'CRT Reversal' },
  ]

  it('agrupa por setup y calcula métricas por grupo', () => {
    const groups = byGroup(trades, (x) => x.setup)
    expect(groups).toHaveLength(3)
    const reversal = groups.find((g) => g.key === 'CRT Reversal')!
    expect(reversal.metrics.count).toBe(2)
    expect(reversal.metrics.wins).toBe(1)
    expect(reversal.metrics.losses).toBe(1)
    expect(reversal.metrics.totalPnl).toBe(-50)
  })

  it('ordena por P&L total descendente', () => {
    const groups = byGroup(trades, (x) => x.setup)
    expect(groups[0].metrics.totalPnl).toBeGreaterThanOrEqual(groups[1].metrics.totalPnl)
  })
})

describe('drawdownCurve / maxDrawdown', () => {
  const trades = [
    t(100, 50, '2026-12-01T10:00:00Z'),
    t(-50, 50, '2026-12-02T10:00:00Z'),
    t(-80, 50, '2026-12-03T10:00:00Z'),
    t(200, 50, '2026-12-04T10:00:00Z'),
  ]

  it('calcula drawdown acumulado', () => {
    const dd = drawdownCurve(trades)
    expect(dd).toHaveLength(4)
    // +100 → peak 100 dd 0; -50 → peak 100 dd 50; -80 → peak 100 dd 130
    expect(dd[0].drawdown).toBe(0)
    expect(dd[1].drawdown).toBe(50)
    expect(dd[2].drawdown).toBe(130)
    expect(dd[3].drawdown).toBe(0) // nuevo máximo
  })

  it('devuelve el máximo drawdown', () => {
    expect(maxDrawdown(trades)).toBe(130)
    expect(maxDrawdown([])).toBe(0)
  })
})

describe('streaks', () => {
  it('calcula rachas actuales y máximas', () => {
    const trades = [
      t(100, 50, '2026-12-01T10:00:00Z'),
      t(50, 50, '2026-12-02T10:00:00Z'),
      t(-30, 50, '2026-12-03T10:00:00Z'),
      t(-40, 50, '2026-12-04T10:00:00Z'),
      t(-20, 50, '2026-12-05T10:00:00Z'),
      t(70, 50, '2026-12-06T10:00:00Z'),
    ]
    const s = streaks(trades)
    expect(s.current).toBe(1)
    expect(s.currentType).toBe('win')
    expect(s.maxWin).toBe(2)
    expect(s.maxLoss).toBe(3)
  })

  it('lista vacía devuelve ceros', () => {
    const s = streaks([])
    expect(s.current).toBe(0)
    expect(s.currentType).toBeNull()
    expect(s.maxWin).toBe(0)
    expect(s.maxLoss).toBe(0)
  })
})

describe('byWeekday', () => {
  it('agrupa por día de la semana', () => {
    const trades = [
      t(100, 50, '2026-12-01T10:00:00Z'), // martes
      t(-50, 50, '2026-12-02T10:00:00Z'), // miércoles
      t(30, 50, '2026-12-01T14:00:00Z'),  // martes
    ]
    const w = byWeekday(trades)
    const mar = w.find((x) => x.label === 'Mar')!
    expect(mar.pnl).toBe(130)
    expect(mar.count).toBe(2)
    const mie = w.find((x) => x.label === 'Mié')!
    expect(mie.pnl).toBe(-50)
    expect(mie.count).toBe(1)
  })
})

describe('bestWorst', () => {
  it('devuelve mejor y peor operación', () => {
    const trades = [
      t(100, 50, '2026-12-01T10:00:00Z'),
      t(-200, 50, '2026-12-02T10:00:00Z'),
      t(50, 50, '2026-12-03T10:00:00Z'),
    ]
    const bw = bestWorst(trades)
    expect(bw.best?.pnl).toBe(100)
    expect(bw.worst?.pnl).toBe(-200)
  })

  it('lista vacía devuelve null', () => {
    expect(bestWorst([])).toEqual({ best: null, worst: null })
  })
})

describe('trackRecordProjection', () => {
  const trades = [
    t(100, 50, '2026-12-01T10:00:00Z'),
    t(-50, 50, '2026-12-02T10:00:00Z'),
    t(200, 50, '2026-12-03T10:00:00Z'),
    t(-100, 50, '2026-12-04T10:00:00Z'),
    t(150, 50, '2026-12-05T10:00:00Z'),
  ]

  it('calcula expectancy y proyección mensual', () => {
    const p = trackRecordProjection(trades, 50000, 5000, 500, 2000, new Date('2026-12-05T10:00:00Z'))
    expect(p.expectancy).toBe(60) // (100 - 50 + 200 - 100 + 150) / 5 = 60
    expect(p.winrate).toBe(60) // 3 ganadoras / 5 = 60%
    // wins: 100 + 200 + 150 = 450 gross profit
    // losses: 50 + 100 = 150 gross loss
    // profit factor = 450 / 150 = 3
    expect(p.profitFactor).toBe(3)
    expect(p.tradesPerDay).toBeGreaterThan(0)
    expect(p.projectedMonthlyPnl).toBe(p.tradesPerDay * 30 * 60)
  })

  it('calcula trades necesarios para objetivo', () => {
    const p = trackRecordProjection(trades, 50000, 300, 500, 2000, new Date('2026-12-05T10:00:00Z'))
    // expectancy = 60, target = 300, trades needed = ceil(300/60) = 5
    expect(p.tradesToTarget).toBe(5)
    expect(p.daysToTarget).toBeGreaterThan(0)
  })

  it('objeto inalcanzable si expectancy <= 0', () => {
    const losing = [t(-100, 50), t(-200, 50)]
    const p = trackRecordProjection(losing, 50000, 1000, 500, 2000)
    expect(p.tradesToTarget).toBeNull()
    expect(p.daysToTarget).toBeNull()
  })

  it('lista vacía devuelve ceros', () => {
    const p = trackRecordProjection([], 50000, 1000, 500, 2000)
    expect(p.expectancy).toBe(0)
    expect(p.winrate).toBe(0)
    expect(p.projectedMonthlyPnl).toBe(0)
    expect(p.tradesToTarget).toBeNull()
  })
})

describe('projectedEquityCurve', () => {
  const trades = [
    t(100, 50, '2026-12-01T10:00:00Z'),
    t(-50, 50, '2026-12-02T10:00:00Z'),
    t(200, 50, '2026-12-03T10:00:00Z'),
  ]

  it('genera proyección mensual', () => {
    const curve = projectedEquityCurve(trades, 10000, 3, new Date('2026-12-03T10:00:00Z'))
    expect(curve).toHaveLength(4) // 0, 1, 2, 3 months ahead
    expect(curve[0].projectedBalance).toBe(10000)
    expect(curve[0].cumulativePnl).toBe(0)
    expect(curve[3].projectedBalance).toBeGreaterThan(10000) // positive expectancy grows
  })

  it('sin operaciones no crece', () => {
    const curve = projectedEquityCurve([], 10000, 3)
    expect(curve.every((p) => p.projectedBalance === 10000)).toBe(true)
    expect(curve.every((p) => p.cumulativePnl === 0)).toBe(true)
  })
})
