import type { TagCatalog } from '../types'

// Catálogos iniciales de Candle Range Theory (CRT). El usuario puede añadir/quitar los suyos.
export const DEFAULT_TAGS: TagCatalog = {
  playbook: ['CRT Reversal', 'CRT Continuation', 'Range Sweep', 'Key Level CRT'],
  liquidity: ['Range High', 'Range Low', 'Session Liquidity', 'Equal Highs', 'Equal Lows', 'Prev High / Low'],
  confluences: ['Range Sweep', 'Liquidity Pool', 'HTF Key Level', 'FVG', 'Order Block'],
  confirmations: ['Close Inside', 'Close Outside', 'Rejection Wick', 'Displacement', 'MSS / CISD'],
  context: ['HTF Bias alcista', 'HTF Bias bajista', 'Rango comprimido', 'Rango expandido', 'Día de noticias'],
  emotionsPos: ['Paciente', 'Disciplinado', 'Confiado', 'Enfocado', 'Calmado'],
  emotionsNeg: ['FOMO', 'Miedo', 'Ansioso', 'Impaciente', 'Avaricioso', 'Frustrado', 'Dudoso'],
  exitReasons: ['Objetivo alcanzado', 'Stop Loss', 'Break-even', 'Cierre manual', 'Fin de sesión'],
  noTradeReasons: ['Sin setup CRT', 'Rango no formado', 'Noticias de alto impacto', 'Límite diario alcanzado', 'Descanso / personal'],
}

export const SESSIONS = ['Asia', 'London', 'NY AM', 'NY PM', 'Sin sesión'] as const
export const TRADE_TYPES = ['Scalp', 'Intradía', 'Swing'] as const
export const ASSET_TYPES = ['Futuros', 'Forex', 'Acciones', 'Cripto', 'Opciones'] as const
export const GRADES = ['A+', 'A', 'B', 'C', 'F'] as const

/** Valor en USD de 1 punto por contrato. */
export const POINT_VALUE: Record<string, number> = {
  MNQ: 2, NQ: 20, MES: 5, ES: 50, MYM: 0.5, YM: 5, M2K: 5, RTY: 50, MGC: 10, GC: 100, MCL: 100, CL: 1000,
}
