import { parse } from 'date-fns'
import type { Direction, NoTradeDay, Trade } from '../types'
import { calcTrade, buildClosedAt, pointValue, sessionFromTime } from './tradeCalc'

export type NewTrade = Omit<Trade, 'id'>

/** Parser CSV mínimo (comillas dobles, separador , o ;). */
export function parseCsv(text: string): string[][] {
  const first = text.split(/\r?\n/, 1)[0] ?? ''
  const sep = (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ';' : ','
  const rows: string[][] = []
  let row: string[] = [], cell = '', q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++ } else q = false } else cell += c
    } else if (c === '"') q = true
    else if (c === sep) { row.push(cell); cell = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(cell); cell = ''
      if (row.some((x) => x.trim() !== '')) rows.push(row)
      row = []
    } else cell += c
  }
  row.push(cell)
  if (row.some((x) => x.trim() !== '')) rows.push(row)
  return rows
}

const ALIASES: Record<string, string[]> = {
  symbol: ['symbol', 'simbolo', 'símbolo', 'ticker'],
  date: ['date', 'fecha'],
  direction: ['direction', 'direccion', 'dirección', 'side', 'lado'],
  entry: ['entry', 'entrada', 'entryprice', 'precioentrada'],
  exit: ['exit', 'salida', 'exitprice', 'preciosalida'],
  stop: ['stop', 'stoploss', 'sl'],
  target: ['target', 'objetivo', 'tp'],
  size: ['size', 'qty', 'quantity', 'cantidad', 'tamano', 'tamaño'],
  pnl: ['pnl', 'p&l', 'profit', 'resultado'],
  risk: ['risk', 'riesgo'],
  entryTime: ['entrytime', 'horaentrada'],
  exitTime: ['exittime', 'horasalida'],
  name: ['name', 'nombre'],
}

const norm = (s: string) => s.trim().toLowerCase().replace(/[\s_-]/g, '')
const toNum = (s: string | undefined) => {
  if (s === undefined || s.trim() === '') return undefined
  const n = Number(s.trim().replace(/[$\s]/g, '').replace(',', '.'))
  return Number.isFinite(n) ? n : undefined
}
function toDate(s: string): string | null {
  for (const f of ['yyyy-MM-dd', 'dd/MM/yyyy', 'd/M/yyyy', 'MM/dd/yyyy']) {
    const d = parse(s.trim(), f, new Date())
    if (!Number.isNaN(d.getTime())) return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }
  return null
}

/** Convierte un CSV en operaciones de una cuenta. Devuelve también los errores por fila. */
export function parseTradesCsv(text: string, accountId: string): { trades: NewTrade[]; errors: string[] } {
  const rows = parseCsv(text)
  if (rows.length < 2) return { trades: [], errors: ['El CSV necesita una cabecera y al menos una fila.'] }
  const header = rows[0].map(norm)
  const col = (key: string) => header.findIndex((h) => ALIASES[key].map(norm).includes(h))
  const idx = Object.fromEntries(Object.keys(ALIASES).map((k) => [k, col(k)])) as Record<string, number>
  if (idx.symbol < 0 || idx.date < 0) return { trades: [], errors: ['Faltan columnas obligatorias: symbol y date.'] }

  const trades: NewTrade[] = [], errors: string[] = []
  rows.slice(1).forEach((r, n) => {
    const line = n + 2
    const get = (k: string) => (idx[k] >= 0 ? r[idx[k]] : undefined)
    const symbol = get('symbol')?.trim().toUpperCase()
    const date = toDate(get('date') ?? '')
    if (!symbol) return errors.push(`Fila ${line}: símbolo vacío.`)
    if (!date) return errors.push(`Fila ${line}: fecha no válida.`)
    const dirRaw = (get('direction') ?? '').trim().toLowerCase()
    const direction: Direction = ['short', 'sell', 'venta', 'corto'].includes(dirRaw) ? 'short' : 'long'
    const entry = toNum(get('entry')), exit = toNum(get('exit')), stop = toNum(get('stop'))
    const target = toNum(get('target')), size = toNum(get('size'))
    const calc = calcTrade({ direction, entry, exit, stop, target, size, partials: [], adds: [], pointValue: pointValue(symbol) })
    const pnl = toNum(get('pnl')) ?? calc.pnl
    if (pnl === undefined || pnl === null) return errors.push(`Fila ${line}: falta el P&L y no se pudo calcular.`)
    const entryTime = get('entryTime')?.trim() || undefined
    const exitTime = get('exitTime')?.trim() || undefined
    const closedAt = buildClosedAt(date, exitTime, entryTime)
    if (!closedAt) return errors.push(`Fila ${line}: fecha/hora no válida.`)
    trades.push({
      accountId, symbol, setup: '', pnl, closedAt, direction,
      session: (entryTime && sessionFromTime(entryTime)) || 'Sin sesión',
      riskDollars: toNum(get('risk')) ?? calc.risk ?? 0,
      name: get('name')?.trim() || undefined,
      entryPrice: entry, exitPrice: exit, stopLoss: stop, target, size,
      plannedRR: calc.plannedRR ?? undefined, realizedRR: calc.realizedRR ?? undefined,
      entryTime, exitTime, assetType: 'Futuros',
    })
  })
  return { trades, errors }
}

// ---------------------------------------------------------------------------
// CSV de resumen diario EOD
// Cabecera: Día / Fecha, Balance Inicial ($), PnL Neto Día ($), Nº Trades, Balance EOD ($), ...
// ---------------------------------------------------------------------------

export type NewNoTradeDay = Omit<NoTradeDay, 'id'>

/** "$25.000,00" → 25000 · "-$235,50" → -235.5 · "($235,50)" → -235.5 · vacío/ilegible → undefined */
export function parseMoney(raw: string | undefined): number | undefined {
  if (raw === undefined) return undefined
  let s = raw.trim()
  if (s === '') return undefined
  let neg = false
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1) }
  s = s.replace(/[$€\s]/g, '')
  if (s.startsWith('-')) { neg = !neg; s = s.slice(1) } else if (s.startsWith('+')) s = s.slice(1)
  if (!/^\d{1,3}(\.\d{3})*(,\d+)?$|^\d+(,\d+)?$/.test(s)) return undefined
  const n = Number(s.replace(/\./g, '').replace(',', '.'))
  if (!Number.isFinite(n)) return undefined
  return neg ? -n : n
}

/** DD/MM/YYYY → yyyy-MM-dd (null si no es una fecha real). */
export function parseDmy(raw: string): string | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(raw.trim())
  if (!m) return null
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const date = new Date(y, mo - 1, d)
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return null
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

const NO_TRADE_NOTE = /sin\s+operaci|no\s+trad|no\s+oper|sin\s+trad/i

export function isEodCsv(rows: string[][]): boolean {
  const h = (rows[0] ?? []).map(norm)
  return h.some((x) => x.includes('pnlneto')) && h.some((x) => x.includes('fecha'))
}

export interface EodImport {
  trades: NewTrade[]
  noTradeDays: NewNoTradeDay[]
  errors: string[]
}

/**
 * Importa un resumen diario EOD a una cuenta.
 * - Sin fecha → se ignora (p. ej. fila final que solo trae el balance).
 * - PnL ≠ 0 → un registro `source: 'eod'` con ese PnL (un registro por día).
 * - PnL = 0 sin operaciones (Nº Trades = 0 o nota "Sin operaciones"/"No trades") → día sin operar.
 * - PnL = 0 con trades hechos (break-even) → registro con PnL 0 (ni ganada ni perdida).
 */
export function parseEodCsv(text: string, accountId: string): EodImport {
  const rows = parseCsv(text)
  const out: EodImport = { trades: [], noTradeDays: [], errors: [] }
  const header = (rows[0] ?? []).map(norm)
  const find = (pred: (h: string) => boolean) => header.findIndex(pred)
  const iDate = find((h) => h.includes('fecha'))
  const iPnl = find((h) => h.includes('pnlneto'))
  const iCount = find((h) => h.includes('trades'))
  const iNote = find((h) => h.includes('nota'))
  if (iDate < 0 || iPnl < 0) {
    out.errors.push('Faltan las columnas "Día / Fecha" y "PnL Neto Día ($)".')
    return out
  }

  rows.slice(1).forEach((r, n) => {
    const line = n + 2
    const rawDate = (r[iDate] ?? '').trim()
    if (rawDate === '') return // fila vacía o solo con balance
    const date = parseDmy(rawDate)
    if (!date) return void out.errors.push(`Fila ${line}: fecha no válida (“${rawDate}”, se espera DD/MM/YYYY).`)
    if (r.length > header.length) {
      return void out.errors.push(`Fila ${line}: tiene más columnas que la cabecera (¿importes con coma sin comillas?).`)
    }
    const pnlRaw = (r[iPnl] ?? '').trim()
    const pnl = pnlRaw === '' ? 0 : parseMoney(pnlRaw)
    if (pnl === undefined) return void out.errors.push(`Fila ${line}: PnL no válido (“${pnlRaw}”).`)
    const count = iCount >= 0 ? Number((r[iCount] ?? '').trim() || 0) : undefined
    const note = iNote >= 0 ? (r[iNote] ?? '').trim() : ''

    if (pnl === 0) {
      const noActivity = count === 0 || NO_TRADE_NOTE.test(note) || (count === undefined && note === '')
      if (noActivity) {
        out.noTradeDays.push({ accountId, date, reason: 'Sin operaciones', note })
        return
      }
    }
    const closedAt = buildClosedAt(date)
    if (!closedAt) return void out.errors.push(`Fila ${line}: fecha no válida.`)
    out.trades.push({
      accountId, symbol: 'EOD', setup: '', session: 'Sin sesión', pnl, riskDollars: 0, closedAt, source: 'eod',
      name: `Resumen EOD${count ? ` · ${count} ${count === 1 ? 'trade' : 'trades'}` : ''}`,
      notes: note || undefined,
    })
  })
  return out
}

/** Quita lo que ya existe en la cuenta (misma fecha) para que importar dos veces no duplique. */
export function filterNewEod(
  r: EodImport, existingTrades: Trade[], existingDays: NoTradeDay[],
): EodImport & { skipped: number } {
  const dayOf = (iso: string) => {
    const d = new Date(iso)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }
  const eod = new Set(existingTrades.filter((t) => t.source === 'eod').map((t) => `${t.accountId}|${dayOf(t.closedAt)}`))
  const days = new Set(existingDays.map((d) => `${d.accountId}|${d.date}`))
  const trades = r.trades.filter((t) => !eod.has(`${t.accountId}|${dayOf(t.closedAt)}`))
  const noTradeDays = r.noTradeDays.filter((d) => !days.has(`${d.accountId}|${d.date}`))
  return { ...r, trades, noTradeDays, skipped: r.trades.length - trades.length + r.noTradeDays.length - noTradeDays.length }
}

export type CsvImport = EodImport & { kind: 'trades' | 'eod' }

/** Detecta el formato por la cabecera: resumen EOD o lista de operaciones. */
export function parseImportCsv(text: string, accountId: string): CsvImport {
  if (isEodCsv(parseCsv(text))) return { kind: 'eod', ...parseEodCsv(text, accountId) }
  return { kind: 'trades', noTradeDays: [], ...parseTradesCsv(text, accountId) }
}
