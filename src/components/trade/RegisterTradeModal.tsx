import { FileUp, Settings2, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { filterNewEod, parseImportCsv, type CsvImport } from '../../lib/csv'
import { todayStr } from '../../lib/tradeCalc'
import { useStore } from '../../store'
import type { Trade } from '../../types'
import { ConfirmDialog, Modal } from '../Modal'
import { CrtBreakdownCard, DataCard, ExecutionCard, GradeNotesCards, PlaybookCards, PsychologyCards } from './Cards'
import { emptyForm, formToTrade, isDirty, tradeToForm, type TradeForm } from './formState'
import { ImagePanel } from './ImagePanel'
import { NoTradeForm, type NoTradeState } from './NoTradeForm'

type FormTab = 'basic' | 'advanced' | 'notrade'
const TABS: { id: FormTab; label: string }[] = [
  { id: 'basic', label: 'Básico' },
  { id: 'advanced', label: 'Avanzado' },
  { id: 'notrade', label: 'Día sin operar' },
]
// localStorage admite ~5 MB; dejamos margen para el resto de datos de la app.
const STORAGE_BUDGET = 4_500_000

export function RegisterTradeModal({ onClose, trade }: { onClose: () => void; trade?: Trade | null }) {
  const { accounts, mode, selected, recordSettings, setRecordSettings, addTrade, updateTrade, addTrades, addNoTradeDay, addNoTradeDays } = useStore()

  const defaultAccount = useMemo(() => {
    if (selected !== 'all' && accounts.some((a) => a.id === selected)) return selected
    return accounts.find((a) => a.mode === mode)?.id ?? accounts[0]?.id ?? ''
  }, [accounts, mode, selected])

  const editing = trade !== null && trade !== undefined
  const [tab, setTab] = useState<FormTab>(editing ? 'advanced' : 'basic')
  const [name, setName] = useState(editing ? (trade.name ?? '') : '')
  const [f, setF] = useState<TradeForm>(() => editing ? tradeToForm(trade, trade.accountId) : emptyForm(defaultAccount))
  const [nt, setNt] = useState<NoTradeState>({ accountId: defaultAccount, date: todayStr(), reason: [], note: '' })
  const [ntImages, setNtImages] = useState<string[]>([])
  const [error, setError] = useState('')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [confirmClose, setConfirmClose] = useState(false)
  const [csv, setCsv] = useState<(CsvImport & { skipped: number }) | null>(null)
  const csvRef = useRef<HTMLInputElement>(null)
  const [initial] = useState(() => JSON.stringify(f))

  const set = (patch: Partial<TradeForm>) => setF((p) => ({ ...p, ...patch }))
  const dirty = isDirty(f, initial) || name !== '' || nt.note !== '' || nt.reason.length > 0 || ntImages.length > 0

  const requestClose = () => (dirty ? setConfirmClose(true) : onClose())
  const closeRef = useRef(requestClose)
  // Con un diálogo anidado abierto, Escape lo gestiona ese diálogo.
  useEffect(() => { closeRef.current = confirmClose || csv ? () => {} : requestClose })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  function fitsStorage(extra: unknown): boolean {
    const { accounts: a, trades, noTradeDays } = useStore.getState()
    return JSON.stringify({ a, trades, noTradeDays, extra }).length < STORAGE_BUDGET
  }

  function save() {
    setError('')
    if (tab === 'notrade') {
      if (!nt.accountId) return setError('Elige una cuenta.')
      if (!nt.date) return setError('Indica la fecha.')
      if (nt.reason.length === 0 && !nt.note.trim()) return setError('Indica un motivo o escribe una nota.')
      const day = { accountId: nt.accountId, date: nt.date, reason: nt.reason[0] ?? '', note: nt.note.trim(), images: ntImages.length ? ntImages : undefined }
      if (!fitsStorage(day)) return setError('Almacenamiento casi lleno: elimina imágenes o exporta una copia y borra datos antiguos.')
      addNoTradeDay(day)
      return onClose()
    }
    const t = formToTrade(f, name)
    if (typeof t === 'string') return setError(t)
    if (!fitsStorage(t)) return setError('Almacenamiento casi lleno: elimina imágenes de esta operación o exporta una copia y borra datos antiguos.')
    if (editing && trade) {
      updateTrade(trade.id, t)
    } else {
      addTrade(t)
    }
    onClose()
  }

  function reset() {
    setF(emptyForm(defaultAccount)); setName(''); setError('')
    setNt({ accountId: defaultAccount, date: todayStr(), reason: [], note: '' }); setNtImages([])
  }

  async function onCsvFile(file?: File) {
    if (!file) return
    const parsed = parseImportCsv(await file.text(), f.accountId)
    const { trades, noTradeDays } = useStore.getState()
    // Los resúmenes EOD no se duplican si ya se importaron para esa cuenta y fecha.
    setCsv(parsed.kind === 'eod' ? { ...parsed, ...filterNewEod(parsed, trades, noTradeDays) } : { ...parsed, skipped: 0 })
    if (csvRef.current) csvRef.current.value = ''
  }

  if (accounts.length === 0) {
    return (
      <Modal title={editing ? 'Editar operación' : 'Registrar operación'} onClose={onClose}>
        <p className="text-sm text-muted">Crea primero una cuenta para poder registrar operaciones.</p>
      </Modal>
    )
  }

  const advanced = tab === 'advanced'
  const settingLabels: [keyof typeof recordSettings, string][] = [
    ['showMaeMfe', 'MAE / MFE'], ['showScaling', 'Parciales / Añadidos'], ['showPsychology', 'Psicología'],
  ]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 p-2 sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && requestClose()}>
      <div role="dialog" aria-modal="true" aria-label={editing ? 'Editar operación' : 'Registrar operación'} className="flex h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-line bg-bg shadow-xl">
        {/* Barra superior */}
        <div className="flex flex-wrap items-center gap-2 border-b border-line bg-card px-4 py-3">
          <input
            className="input !w-auto min-w-48 flex-1 !border-transparent !px-0 text-base font-semibold focus:!ring-0" placeholder="Nombre de la operación" aria-label="Nombre de la operación"
            value={name} onChange={(e) => setName(e.target.value)}
          />
          {tab !== 'notrade' && (
            <button type="button" className="btn" onClick={() => csvRef.current?.click()}><FileUp size={14} /> Importar CSV</button>
          )}
          <input ref={csvRef} type="file" accept=".csv,text/csv" hidden onChange={(e) => void onCsvFile(e.target.files?.[0])} />
          <div className="relative">
            <button type="button" className="btn" aria-expanded={settingsOpen} onClick={() => setSettingsOpen((v) => !v)}>
              <Settings2 size={14} /> Ajustes del registro
            </button>
            {settingsOpen && (
              <div className="card absolute right-0 top-full z-10 mt-1 w-56 p-3 shadow-lg">
                <p className="label mb-2">Bloques opcionales (modo Avanzado)</p>
                {settingLabels.map(([k, label]) => (
                  <label key={k} className="flex cursor-pointer items-center gap-2 py-1 text-sm">
                    <input type="checkbox" checked={recordSettings[k]} onChange={(e) => setRecordSettings({ [k]: e.target.checked })} />
                    {label}
                  </label>
                ))}
              </div>
            )}
          </div>
          <button type="button" className="rounded-md p-1.5 text-muted hover:bg-bg" aria-label="Cerrar" onClick={requestClose}><X size={18} /></button>
        </div>

        {/* Pestañas */}
        <div className="flex gap-1 border-b border-line bg-card px-4 py-2" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => { setTab(t.id); setError('') }}
              className={`cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium ${tab === t.id ? 'bg-ink text-white' : 'text-muted hover:bg-bg hover:text-ink'}`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Cuerpo: izquierda con scroll, derecha fija */}
        <div className="grid min-h-0 flex-1 overflow-y-auto lg:grid-cols-[minmax(0,1fr)_360px] lg:overflow-hidden">
          <div className="space-y-4 p-4 lg:overflow-y-auto">
            {tab === 'notrade' ? (
              <NoTradeForm s={nt} set={(p) => setNt((x) => ({ ...x, ...p }))} />
            ) : (
              <>
                <DataCard f={f} set={set} />
                <ExecutionCard f={f} set={set} advanced={advanced} />
                <PlaybookCards f={f} set={set} />
                {advanced && <CrtBreakdownCard f={f} set={set} />}
                {advanced && recordSettings.showPsychology && <PsychologyCards f={f} set={set} />}
                <GradeNotesCards f={f} set={set} />
              </>
            )}
          </div>
          <div className="p-4 pt-0 lg:overflow-y-auto lg:border-l lg:border-line lg:pt-4">
            {tab === 'notrade'
              ? <ImagePanel images={ntImages} onChange={setNtImages} />
              : <ImagePanel images={f.images} onChange={(images) => set({ images })} />}
          </div>
        </div>

        {/* Pie */}
        <div className="flex items-center justify-between gap-3 border-t border-line bg-card px-4 py-3">
          <p className="text-sm text-neg" role="alert">{error}</p>
          <div className="flex shrink-0 gap-2">
            <button type="button" className="btn" onClick={reset}>Borrar</button>
            <button type="button" className="btn btn-primary" onClick={save}>
              {tab === 'notrade' ? 'Guardar día sin operar' : 'Guardar operación'}
            </button>
          </div>
        </div>
      </div>

      {confirmClose && (
        <ConfirmDialog title="Descartar registro" message="Tienes cambios sin guardar. ¿Cerrar y descartarlos?" confirmLabel="Descartar"
          onConfirm={onClose} onClose={() => setConfirmClose(false)} />
      )}
      {csv && (
        <Modal title="Importar CSV" onClose={() => setCsv(null)}>
          <p className="text-sm">
            {csv.trades.length + csv.noTradeDays.length > 0
              ? `Se importarán ${csv.trades.length} ${csv.kind === 'eod' ? 'registros diarios' : 'operaciones'}${csv.noTradeDays.length ? ` y ${csv.noTradeDays.length} días sin operar` : ''} en la cuenta seleccionada (${accounts.find((a) => a.id === f.accountId)?.name ?? '—'}).`
              : 'No hay nada nuevo que importar.'}
          </p>
          {csv.skipped > 0 && <p className="mt-1 text-xs text-muted">{csv.skipped} ya existían en la cuenta y se omiten.</p>}
          {csv.errors.length > 0 && (
            <ul className="mt-2 max-h-32 list-disc overflow-y-auto pl-5 text-xs text-neg">
              {csv.errors.slice(0, 20).map((e) => <li key={e}>{e}</li>)}
            </ul>
          )}
          <p className="mt-3 text-xs text-muted">
            {csv.kind === 'eod'
              ? 'Resumen diario EOD: cada día con PnL ≠ 0 se guarda como un único registro; los días sin actividad pasan a “días sin operar”.'
              : 'Columnas: symbol, date (obligatorias); direction, entry, exit, stop, target, size, pnl, risk, entryTime, exitTime, name.'}
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <button className="btn" onClick={() => setCsv(null)}>Cancelar</button>
            <button
              className="btn btn-primary" disabled={csv.trades.length + csv.noTradeDays.length === 0}
              onClick={() => {
                if (!fitsStorage([csv.trades, csv.noTradeDays])) { setCsv({ ...csv, errors: ['Almacenamiento casi lleno.'], trades: [], noTradeDays: [] }); return }
                if (csv.trades.length) addTrades(csv.trades)
                if (csv.noTradeDays.length) addNoTradeDays(csv.noTradeDays)
                setCsv(null); onClose()
              }}
            >
              Importar
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
