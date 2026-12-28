import { useMemo } from 'react'
import { useStore } from '../store'
import { computeMetrics, equityCurve, weeklySummary } from './metrics'

/** Cuentas y operaciones del modo activo + cuenta seleccionada, con métricas derivadas. */
export function useScope() {
  const { accounts, trades, mode, selected } = useStore()

  return useMemo(() => {
    const modeAccounts = accounts.filter((a) => a.mode === mode)
    const scopeAccounts =
      selected === 'all' ? modeAccounts : modeAccounts.filter((a) => a.id === selected)
    const ids = new Set(scopeAccounts.map((a) => a.id))
    const scopeTrades = trades.filter((t) => ids.has(t.accountId))
    const metrics = computeMetrics(scopeTrades)
    const since = Date.now() - 7 * 86_400_000
    const pnl7 = computeMetrics(scopeTrades.filter((t) => new Date(t.closedAt).getTime() >= since)).totalPnl
    const initialBalance = scopeAccounts.reduce((s, a) => s + a.initialBalance, 0)
    return {
      modeAccounts,
      scopeAccounts,
      scopeTrades,
      metrics,
      initialBalance,
      pnlPct: initialBalance > 0 ? (metrics.totalPnl / initialBalance) * 100 : 0,
      pnl7Pct: initialBalance > 0 ? (pnl7 / initialBalance) * 100 : 0,
      curve: equityCurve(scopeTrades),
      weeks: weeklySummary(scopeTrades),
    }
  }, [accounts, trades, mode, selected])
}
