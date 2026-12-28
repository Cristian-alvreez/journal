import { format } from 'date-fns'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { DEFAULT_TAGS } from './lib/crt'
import { buildSeed } from './lib/seed'
import type {
  Account, AccountSelection, BackupFile, Mode, NoTradeDay, RecordSettings, Tab, TagCatalog, TagGroup, Trade,
} from './types'

export const CHECKLIST_ITEMS = [
  { id: 'news', label: 'Revisar calendario económico' },
  { id: 'levels', label: 'Marcar niveles clave (PDH/PDL, VWAP)' },
  { id: 'bias', label: 'Definir sesgo del día' },
  { id: 'risk', label: 'Fijar riesgo máximo diario' },
  { id: 'plan', label: 'Solo operar setups del plan' },
]

const todayKey = () => format(new Date(), 'yyyy-MM-dd')

interface State {
  accounts: Account[]
  trades: Trade[]
  noTradeDays: NoTradeDay[]
  recordSettings: RecordSettings
  /** Catálogos de tags (iniciales de CRT + los propios del usuario) */
  tags: TagCatalog
  mode: Mode
  selected: AccountSelection
  tab: Tab
  /** id del ítem -> fecha (yyyy-MM-dd) en la que se marcó; vale solo si es hoy */
  checklist: Record<string, string>

  setMode: (m: Mode) => void
  selectAccount: (id: AccountSelection) => void
  setTab: (t: Tab) => void
  addAccount: (a: Omit<Account, 'id'>) => string
  updateAccount: (id: string, patch: Partial<Omit<Account, 'id'>>) => void
  /** Elimina la cuenta y sus operaciones. */
  deleteAccount: (id: string) => void
  addTrade: (t: Omit<Trade, 'id'>) => void
  addTrades: (t: Omit<Trade, 'id'>[]) => void
  addNoTradeDay: (d: Omit<NoTradeDay, 'id'>) => void
  addNoTradeDays: (d: Omit<NoTradeDay, 'id'>[]) => void
  deleteNoTradeDay: (id: string) => void
  setRecordSettings: (patch: Partial<RecordSettings>) => void
  addTag: (group: TagGroup, label: string) => void
  removeTag: (group: TagGroup, label: string) => void
  deleteTrade: (id: string) => void
  deleteTrades: (ids: string[]) => void
  updateTrade: (id: string, patch: Partial<Omit<Trade, 'id' | 'accountId'>>) => void
  toggleCheck: (id: string) => void
  exportData: () => BackupFile
  importData: (data: unknown) => void
}

const seed = buildSeed()

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      accounts: seed.accounts,
      trades: seed.trades,
      noTradeDays: [],
      recordSettings: { showMaeMfe: true, showScaling: true, showPsychology: true },
      tags: DEFAULT_TAGS,
      mode: 'live',
      selected: 'all',
      tab: 'panel',
      checklist: {},

      setMode: (mode) => set({ mode, selected: 'all' }),
      selectAccount: (selected) => set({ selected }),
      setTab: (tab) => set({ tab }),

      addAccount: (a) => {
        const id = crypto.randomUUID()
        set((s) => ({ accounts: [...s.accounts, { ...a, id }], mode: a.mode, selected: id }))
        return id
      },
      updateAccount: (id, patch) =>
        set((s) => {
          const accounts = s.accounts.map((a) => (a.id === id ? { ...a, ...patch } : a))
          const moved = accounts.find((a) => a.id === id)
          // Si cambió de modo, seguimos viéndola cambiando el modo activo.
          return moved && moved.mode !== s.mode && s.selected === id
            ? { accounts, mode: moved.mode }
            : { accounts }
        }),
      deleteAccount: (id) =>
        set((s) => ({
          accounts: s.accounts.filter((a) => a.id !== id),
          trades: s.trades.filter((t) => t.accountId !== id),
          noTradeDays: s.noTradeDays.filter((d) => d.accountId !== id),
          selected: s.selected === id ? 'all' : s.selected,
        })),

      addTrade: (t) => set((s) => ({ trades: [...s.trades, { ...t, id: crypto.randomUUID() }] })),
      addTrades: (ts) =>
        set((s) => ({ trades: [...s.trades, ...ts.map((t) => ({ ...t, id: crypto.randomUUID() }))] })),
      addNoTradeDay: (d) =>
        set((s) => ({ noTradeDays: [...s.noTradeDays, { ...d, id: crypto.randomUUID() }] })),
      addNoTradeDays: (ds) =>
        set((s) => ({ noTradeDays: [...s.noTradeDays, ...ds.map((d) => ({ ...d, id: crypto.randomUUID() }))] })),
      deleteNoTradeDay: (id) => set((s) => ({ noTradeDays: s.noTradeDays.filter((d) => d.id !== id) })),
      setRecordSettings: (patch) => set((s) => ({ recordSettings: { ...s.recordSettings, ...patch } })),
      addTag: (group, label) =>
        set((s) => {
          const l = label.trim()
          if (!l || s.tags[group].some((x) => x.toLowerCase() === l.toLowerCase())) return {}
          return { tags: { ...s.tags, [group]: [...s.tags[group], l] } }
        }),
      removeTag: (group, label) =>
        set((s) => ({ tags: { ...s.tags, [group]: s.tags[group].filter((x) => x !== label) } })),
      deleteTrade: (id) => set((s) => ({ trades: s.trades.filter((t) => t.id !== id) })),
      deleteTrades: (ids) =>
        set((s) => {
          const idSet = new Set(ids)
          return { trades: s.trades.filter((t) => !idSet.has(t.id)) }
        }),
      updateTrade: (id, patch) =>
        set((s) => {
          const trades = s.trades.map((t) => (t.id === id ? { ...t, ...patch } : t))
          return { trades }
        }),

      toggleCheck: (id) =>
        set((s) => {
          const next = { ...s.checklist }
          if (next[id] === todayKey()) delete next[id]
          else next[id] = todayKey()
          return { checklist: next }
        }),

      exportData: () => ({
        version: 1,
        exportedAt: new Date().toISOString(),
        accounts: get().accounts,
        trades: get().trades,
        noTradeDays: get().noTradeDays,
      }),
      importData: (data) => {
        const parsed = parseBackup(data)
        set({ accounts: parsed.accounts, trades: parsed.trades, noTradeDays: parsed.noTradeDays, selected: 'all' })
      },
    }),
    {
      name: 'journal:v1',
      // Datos guardados antes de añadir campos nuevos: completamos con los valores por defecto.
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<State>
        return {
          ...current, ...p,
          recordSettings: { ...current.recordSettings, ...p.recordSettings },
          tags: { ...current.tags, ...p.tags },
        }
      },
      partialize: (s) => ({
        accounts: s.accounts,
        trades: s.trades,
        noTradeDays: s.noTradeDays,
        recordSettings: s.recordSettings,
        tags: s.tags,
        mode: s.mode,
        selected: s.selected,
        checklist: s.checklist,
      }),
    },
  ),
)

export const isCheckedToday = (checklist: Record<string, string>, id: string) =>
  checklist[id] === todayKey()

// ---- Validación de importación ----

const MODES = ['sim', 'live']
const STATUSES = ['active', 'passed', 'failed', 'funded']
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const isStr = (v: unknown): v is string => typeof v === 'string' && v.length > 0
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

const ARRAY_KEYS = [
  'playbook', 'liquidityTargets', 'crtConfluences', 'crtConfirmations', 'crtContext', 'emotions', 'images',
] as const

export function parseBackup(data: unknown): { accounts: Account[]; trades: Trade[]; noTradeDays: NoTradeDay[] } {
  if (!isObj(data) || !Array.isArray(data.accounts) || !Array.isArray(data.trades)) {
    throw new Error('El archivo no tiene el formato esperado (accounts y trades).')
  }
  const accounts: Account[] = data.accounts.map((a, i) => {
    if (
      !isObj(a) || !isStr(a.id) || !isStr(a.name) || !isNum(a.initialBalance) ||
      !MODES.includes(a.mode as string) || !STATUSES.includes(a.status as string)
    ) throw new Error(`Cuenta inválida en la posición ${i + 1}.`)
    return {
      id: a.id, name: a.name, initialBalance: a.initialBalance,
      mode: a.mode as Mode, status: a.status as Account['status'],
    }
  })
  const ids = new Set(accounts.map((a) => a.id))
  const trades: Trade[] = data.trades.map((t, i) => {
    if (
      !isObj(t) || !isStr(t.id) || !isStr(t.accountId) || !isStr(t.symbol) ||
      !isNum(t.pnl) || !isNum(t.riskDollars) || !isStr(t.closedAt) ||
      Number.isNaN(new Date(t.closedAt as string).getTime())
    ) throw new Error(`Operación inválida en la posición ${i + 1}.`)
    if (!ids.has(t.accountId)) throw new Error(`La operación ${i + 1} apunta a una cuenta inexistente.`)
    // Conserva los campos opcionales del registro detallado; sanea los arrays.
    const trade = {
      ...t,
      setup: typeof t.setup === 'string' ? t.setup : '',
      session: typeof t.session === 'string' ? t.session : '',
    } as unknown as Trade
    for (const k of ARRAY_KEYS) {
      const v = (trade as unknown as Record<string, unknown>)[k]
      if (v !== undefined && !(Array.isArray(v) && v.every((x) => typeof x === 'string'))) {
        delete (trade as unknown as Record<string, unknown>)[k]
      }
    }
    return trade
  })
  const rawDays = data.noTradeDays === undefined ? [] : data.noTradeDays
  if (!Array.isArray(rawDays)) throw new Error('noTradeDays no tiene el formato esperado.')
  const noTradeDays: NoTradeDay[] = rawDays.map((d, i) => {
    if (!isObj(d) || !isStr(d.id) || !isStr(d.accountId) || !isStr(d.date) || !ids.has(d.accountId)) {
      throw new Error(`Día sin operar inválido en la posición ${i + 1}.`)
    }
    return {
      id: d.id, accountId: d.accountId, date: d.date,
      reason: typeof d.reason === 'string' ? d.reason : '',
      note: typeof d.note === 'string' ? d.note : '',
      images: Array.isArray(d.images) ? d.images.filter((x): x is string => typeof x === 'string') : undefined,
    }
  })
  return { accounts, trades, noTradeDays }
}
