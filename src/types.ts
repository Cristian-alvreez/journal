export type Mode = 'sim' | 'live'
export type AccountStatus = 'active' | 'passed' | 'failed' | 'funded'

export interface Account {
  id: string
  name: string
  initialBalance: number
  mode: Mode
  status: AccountStatus
}

export type Direction = 'long' | 'short'
export type Grade = 'A+' | 'A' | 'B' | 'C' | 'F'
export type RevengeState = 'none' | 'possible' | 'revenge'

/** Parcial (cierre parcial) o añadido (entrada adicional). */
export interface Fill {
  price: number
  size: number
}

/**
 * Operación. Los campos obligatorios son los que usa `lib/metrics.ts`;
 * el resto es el registro detallado (Candle Range Theory) y es opcional
 * para que los datos antiguos y los importados sigan siendo válidos.
 */
export interface Trade {
  id: string
  accountId: string
  symbol: string
  /** Playbook principal (primer elemento de `playbook`), por compatibilidad. */
  setup: string
  session: string
  pnl: number
  riskDollars: number
  closedAt: string // ISO
  /** 'eod' = resumen diario importado (un registro por día, no una operación individual) */
  source?: 'eod'

  name?: string
  direction?: Direction
  assetType?: string
  tradeType?: string
  followedPlan?: boolean
  entryPrice?: number
  exitPrice?: number
  stopLoss?: number
  target?: number
  size?: number
  plannedRR?: number
  realizedRR?: number
  entryTime?: string // HH:mm (hora de Nueva York)
  exitTime?: string // HH:mm
  partials?: Fill[]
  adds?: Fill[]
  mae?: number // USD
  mfe?: number // USD
  exitReason?: string

  // Candle Range Theory
  playbook?: string[]
  liquidityTargets?: string[]
  crtConfluences?: string[]
  crtConfirmations?: string[]
  crtContext?: string[]

  revenge?: RevengeState
  emotions?: string[]
  grade?: Grade
  notes?: string
  /** data URLs (comprimidas) o URLs externas */
  images?: string[]
}

/** Día sin operar. Vive aparte de `trades`: nunca entra en las métricas. */
export interface NoTradeDay {
  id: string
  accountId: string
  date: string // yyyy-MM-dd
  reason: string
  note: string
  images?: string[]
}

export interface RecordSettings {
  showMaeMfe: boolean
  showScaling: boolean
  showPsychology: boolean
}

export type TagGroup =
  | 'playbook' | 'liquidity' | 'confluences' | 'confirmations' | 'context'
  | 'emotionsPos' | 'emotionsNeg' | 'exitReasons' | 'noTradeReasons'
export type TagCatalog = Record<TagGroup, string[]>

/** 'all' = todas las cuentas del modo activo */
export type AccountSelection = 'all' | string

export type Tab = 'panel' | 'diario' | 'estrategia' | 'analisis'

export interface BackupFile {
  version: 1
  exportedAt: string
  accounts: Account[]
  trades: Trade[]
  noTradeDays?: NoTradeDay[]
}
