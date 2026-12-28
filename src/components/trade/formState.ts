import { calcTrade, buildClosedAt, pointValue, todayStr, type CalcResult } from '../../lib/tradeCalc'
import type { Direction, Fill, Grade, RevengeState, Trade } from '../../types'

export interface FillRow { price: string; size: string }

export interface TradeForm {
  symbol: string
  date: string
  assetType: string
  tradeType: string
  direction: Direction
  session: string
  sessionTouched: boolean
  followedPlan: boolean | null
  accountId: string

  entryPrice: string
  exitPrice: string
  stopLoss: string
  target: string
  size: string
  risk: string
  riskTouched: boolean
  pnl: string
  pnlTouched: boolean
  plannedRR: string
  plannedTouched: boolean
  realizedRR: string
  realizedTouched: boolean
  entryTime: string
  exitTime: string
  partials: FillRow[]
  adds: FillRow[]
  mae: string
  mfe: string
  exitReason: string[]

  playbook: string[]
  liquidity: string[]
  confluences: string[]
  confirmations: string[]
  context: string[]
  revenge: RevengeState
  emotions: string[]
  grade: Grade | null
  notes: string
  images: string[]
}

export function emptyForm(accountId: string): TradeForm {
  return {
    symbol: 'MNQ', date: todayStr(), assetType: 'Futuros', tradeType: 'Intradía', direction: 'long',
    session: 'Sin sesión', sessionTouched: false, followedPlan: null, accountId,
    entryPrice: '', exitPrice: '', stopLoss: '', target: '', size: '1',
    risk: '', riskTouched: false, pnl: '', pnlTouched: false,
    plannedRR: '', plannedTouched: false, realizedRR: '', realizedTouched: false,
    entryTime: '', exitTime: '', partials: [], adds: [], mae: '', mfe: '', exitReason: [],
    playbook: [], liquidity: [], confluences: [], confirmations: [], context: [],
    revenge: 'none', emotions: [], grade: null, notes: '', images: [],
  }
}

export function num(s: string): number | undefined {
  if (s.trim() === '') return undefined
  const n = Number(s.trim().replace(',', '.'))
  return Number.isFinite(n) ? n : undefined
}

const fills = (rows: FillRow[]): Fill[] =>
  rows.map((r) => ({ price: num(r.price) ?? NaN, size: num(r.size) ?? NaN }))

export function derive(f: TradeForm): CalcResult {
  return calcTrade({
    direction: f.direction, entry: num(f.entryPrice), exit: num(f.exitPrice), stop: num(f.stopLoss),
    target: num(f.target), size: num(f.size), partials: fills(f.partials), adds: fills(f.adds),
    pointValue: pointValue(f.symbol),
  })
}

const fmt = (n: number | null) => (n === null ? null : String(n))

/** Valor mostrado: lo escrito a mano si el usuario tocó el campo; si no, el calculado. */
export function shown(touched: boolean, typed: string, auto: number | null): string {
  return touched ? typed : (fmt(auto) ?? typed)
}

export function resolved(f: TradeForm, d: CalcResult) {
  return {
    pnl: num(shown(f.pnlTouched, f.pnl, d.pnl)),
    risk: num(shown(f.riskTouched, f.risk, d.risk)),
    plannedRR: num(shown(f.plannedTouched, f.plannedRR, d.plannedRR)),
    realizedRR: num(shown(f.realizedTouched, f.realizedRR, d.realizedRR)),
  }
}

export const isDirty = (f: TradeForm, initial: string) => JSON.stringify(f) !== initial

/** Rellena el formulario a partir de una operación guardada (para editarla). */
export function tradeToForm(t: Trade, accountId: string): TradeForm {
  const fillsRows = (fills: Fill[] | undefined): FillRow[] =>
    (fills ?? []).map((f) => ({ price: String(f.price), size: String(f.size) }))
  return {
    symbol: t.symbol,
    date: new Date(t.closedAt).toISOString().slice(0, 10),
    assetType: t.assetType ?? 'Futuros',
    tradeType: t.tradeType ?? 'Intradía',
    direction: t.direction ?? 'long',
    session: t.session,
    sessionTouched: true,
    followedPlan: t.followedPlan ?? null,
    accountId,
    entryPrice: t.entryPrice !== undefined ? String(t.entryPrice) : '',
    exitPrice: t.exitPrice !== undefined ? String(t.exitPrice) : '',
    stopLoss: t.stopLoss !== undefined ? String(t.stopLoss) : '',
    target: t.target !== undefined ? String(t.target) : '',
    size: t.size !== undefined ? String(t.size) : '1',
    risk: t.riskDollars !== 0 ? String(t.riskDollars) : '',
    riskTouched: t.riskDollars !== 0,
    pnl: String(t.pnl),
    pnlTouched: true,
    plannedRR: t.plannedRR !== undefined ? String(t.plannedRR) : '',
    plannedTouched: t.plannedRR !== undefined,
    realizedRR: t.realizedRR !== undefined ? String(t.realizedRR) : '',
    realizedTouched: t.realizedRR !== undefined,
    entryTime: t.entryTime ?? '',
    exitTime: t.exitTime ?? '',
    partials: fillsRows(t.partials),
    adds: fillsRows(t.adds),
    mae: t.mae !== undefined ? String(t.mae) : '',
    mfe: t.mfe !== undefined ? String(t.mfe) : '',
    exitReason: t.exitReason ? [t.exitReason] : [],
    playbook: t.setup ? [t.setup] : [],
    liquidity: t.liquidityTargets ?? [],
    confluences: t.crtConfluences ?? [],
    confirmations: t.crtConfirmations ?? [],
    context: t.crtContext ?? [],
    revenge: t.revenge ?? 'none',
    emotions: t.emotions ?? [],
    grade: t.grade ?? null,
    notes: t.notes ?? '',
    images: t.images ?? [],
  }
}

/** Construye la operación o devuelve un mensaje de error. */
export function formToTrade(f: TradeForm, name: string): Omit<Trade, 'id'> | string {
  const d = derive(f)
  const r = resolved(f, d)
  if (!f.accountId) return 'Elige una cuenta.'
  if (!f.symbol.trim()) return 'Indica el símbolo.'
  if (r.pnl === undefined) return 'Indica el P&L, o rellena precios y tamaño para calcularlo (símbolos sin valor por punto conocido requieren P&L manual).'
  if (r.risk !== undefined && r.risk < 0) return 'El riesgo no puede ser negativo.'
  const closedAt = buildClosedAt(f.date, f.exitTime || undefined, f.entryTime || undefined)
  if (!closedAt) return 'Fecha u hora no válida.'
  const clean = (rows: FillRow[]) => fills(rows).filter((x) => Number.isFinite(x.price) && x.size > 0)
  const partials = clean(f.partials), adds = clean(f.adds)
  const opt = <T,>(v: T | undefined) => v
  return {
    accountId: f.accountId,
    symbol: f.symbol.trim().toUpperCase(),
    setup: f.playbook[0] ?? '',
    session: f.session,
    pnl: r.pnl,
    riskDollars: r.risk ?? 0,
    closedAt,
    name: name.trim() || undefined,
    direction: f.direction,
    assetType: f.assetType,
    tradeType: f.tradeType,
    followedPlan: f.followedPlan ?? undefined,
    entryPrice: opt(num(f.entryPrice)), exitPrice: opt(num(f.exitPrice)),
    stopLoss: opt(num(f.stopLoss)), target: opt(num(f.target)), size: opt(num(f.size)),
    plannedRR: r.plannedRR, realizedRR: r.realizedRR,
    entryTime: f.entryTime || undefined, exitTime: f.exitTime || undefined,
    partials: partials.length ? partials : undefined,
    adds: adds.length ? adds : undefined,
    mae: num(f.mae), mfe: num(f.mfe),
    exitReason: f.exitReason[0],
    playbook: f.playbook, liquidityTargets: f.liquidity,
    crtConfluences: f.confluences, crtConfirmations: f.confirmations, crtContext: f.context,
    revenge: f.revenge, emotions: f.emotions, grade: f.grade ?? undefined,
    notes: f.notes.trim() || undefined,
    images: f.images.length ? f.images : undefined,
  }
}
