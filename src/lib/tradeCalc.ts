import { addMinutes, format, parse } from 'date-fns'
import type { Direction, Fill } from '../types'
import { POINT_VALUE } from './crt'

export const pointValue = (symbol: string): number | null => POINT_VALUE[symbol.trim().toUpperCase()] ?? null

export interface CalcInput {
  direction: Direction
  entry?: number
  exit?: number
  stop?: number
  target?: number
  size?: number
  partials: Fill[]
  adds: Fill[]
  pointValue: number | null
}

export interface CalcResult {
  pnl: number | null
  realizedRR: number | null
  plannedRR: number | null
  risk: number | null
}

const r2 = (n: number) => Math.round(n * 100) / 100
const validFill = (f: Fill) => Number.isFinite(f.price) && Number.isFinite(f.size) && f.size > 0

/**
 * Derivados POR OPERACIÓN (P&L, R:R, riesgo) a partir de precios y tamaño.
 * Las métricas agregadas siguen viviendo solo en `metrics.ts`.
 * 1R = |entrada − stop|. Con añadidos se usa la entrada media; con parciales,
 * lo que queda se cierra al precio de salida.
 */
export function calcTrade(i: CalcInput): CalcResult {
  const out: CalcResult = { pnl: null, realizedRR: null, plannedRR: null, risk: null }
  const dir = i.direction === 'long' ? 1 : -1
  const { entry, stop } = i
  const stopDist = entry !== undefined && stop !== undefined ? Math.abs(entry - stop) : 0

  if (stopDist > 0 && i.target !== undefined) out.plannedRR = r2(Math.abs(i.target - entry!) / stopDist)

  const size = i.size !== undefined && i.size > 0 ? i.size : undefined
  const adds = i.adds.filter(validFill)
  const partials = i.partials.filter(validFill)

  if (entry === undefined) return out

  if (size === undefined) {
    // Sin tamaño solo podemos dar el R:R de una salida simple.
    if (i.exit !== undefined && stopDist > 0 && adds.length === 0 && partials.length === 0) {
      out.realizedRR = r2((dir * (i.exit - entry)) / stopDist)
    }
    return out
  }

  const totalIn = size + adds.reduce((s, a) => s + a.size, 0)
  const avgEntry = (entry * size + adds.reduce((s, a) => s + a.price * a.size, 0)) / totalIn
  if (stopDist > 0 && i.pointValue !== null) out.risk = r2(stopDist * totalIn * i.pointValue)

  const partialSize = partials.reduce((s, p) => s + p.size, 0)
  const remainder = totalIn - partialSize
  if (remainder < -1e-9) return out // parciales mayores que la posición
  if (remainder > 1e-9 && i.exit === undefined) return out // falta el precio de salida

  const exits = [...partials, ...(remainder > 1e-9 ? [{ price: i.exit!, size: remainder }] : [])]
  if (exits.length === 0) return out
  const points = exits.reduce((s, x) => s + x.size * dir * (x.price - avgEntry), 0)

  if (i.pointValue !== null) out.pnl = r2(points * i.pointValue)
  if (stopDist > 0) out.realizedRR = r2(points / totalIn / stopDist)
  return out
}

/** Sesión según la hora de entrada (hora de Nueva York). */
export function sessionFromTime(time: string): string | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(time.trim())
  if (!m) return null
  const mins = Number(m[1]) * 60 + Number(m[2])
  if (mins >= 19 * 60 || mins < 2 * 60) return 'Asia'
  if (mins < 8 * 60 + 30) return 'London'
  if (mins < 12 * 60) return 'NY AM'
  if (mins < 16 * 60) return 'NY PM'
  return 'Sin sesión'
}

/** Fecha de cierre ISO a partir de día + hora de salida (o de entrada; o mediodía). */
export function buildClosedAt(date: string, exitTime?: string, entryTime?: string): string | null {
  const time = [exitTime, entryTime].find((t) => t && /^\d{1,2}:\d{2}$/.test(t)) ?? '12:00'
  const d = parse(`${date} ${time}`, 'yyyy-MM-dd H:mm', new Date())
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

export const todayStr = () => format(new Date(), 'yyyy-MM-dd')
export const nowTimeStr = () => format(addMinutes(new Date(), 0), 'HH:mm')
