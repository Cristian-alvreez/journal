import { ChevronLeft, ChevronRight, Download, Edit2, FileText, Plus, Search, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { money0, pnlColor, signedMoney, signedMoney0 } from '../lib/format'
import { useScope } from '../lib/useScope'
import { useStore } from '../store'
import type { Trade } from '../types'
import { ConfirmDialog, Modal } from './Modal'
import { RegisterTradeModal } from './trade/RegisterTradeModal'
import { TradeDetail } from './trade/TradeDetail'
import { parseImportCsv, filterNewEod, type CsvImport } from '../lib/csv'

const PAGE_SIZE = 25

export function Diary() {
  const { scopeTrades, metrics, scopeAccounts } = useScope()
  const { accounts, deleteTrade, addTrades, addNoTradeDays } = useStore()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Trade | null>(null)
  const [detail, setDetail] = useState<Trade | null>(null)
  const [deleting, setDeleting] = useState<Trade | null>(null)
  const [bulkDeleting, setBulkDeleting] = useState(false)
  const [csvPending, setCsvPending] = useState<string | null>(null)
  const [csvImport, setCsvImport] = useState<(CsvImport & { skipped: number }) | null>(null)
  const [csvError, setCsvError] = useState('')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const jsonRef = useRef<HTMLInputElement>(null)
  const csvRef = useRef<HTMLInputElement>(null)

  // ---- Filtros ----
  const [q, setQ] = useState('')
  const [accountFilter, setAccountFilter] = useState<string>('all')
  const [symbolFilter, setSymbolFilter] = useState('')
  const [setupFilter, setSetupFilter] = useState('')
  const [sessionFilter, setSessionFilter] = useState('')
  const [pnlFilter, setPnlFilter] = useState<'all' | 'win' | 'loss' | 'be'>('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  const symbols = useMemo(
    () => [...new Set(scopeTrades.map((t) => t.symbol))].sort(),
    [scopeTrades],
  )
  const setups = useMemo(
    () => [...new Set(scopeTrades.map((t) => t.setup).filter(Boolean))].sort(),
    [scopeTrades],
  )
  const sessions = useMemo(
    () => [...new Set(scopeTrades.map((t) => t.session))].sort(),
    [scopeTrades],
  )

  const filtered = useMemo(() => {
    const from = dateFrom ? new Date(dateFrom).getTime() : 0
    const to = dateTo ? new Date(dateTo).getTime() + 86_400_000 : Infinity
    const ql = q.toLowerCase()
    return scopeTrades.filter((t) => {
      if (accountFilter !== 'all' && t.accountId !== accountFilter) return false
      if (symbolFilter && t.symbol !== symbolFilter) return false
      if (setupFilter && t.setup !== setupFilter) return false
      if (sessionFilter && t.session !== sessionFilter) return false
      const tMs = new Date(t.closedAt).getTime()
      if (tMs < from || tMs > to) return false
      if (pnlFilter === 'win' && t.pnl <= 0) return false
      if (pnlFilter === 'loss' && t.pnl >= 0) return false
      if (pnlFilter === 'be' && t.pnl !== 0) return false
      const haystack = `${t.name ?? ''} ${t.notes ?? ''} ${t.symbol} ${t.setup}`.toLowerCase()
      return haystack.includes(ql)
    })
  }, [scopeTrades, accountFilter, symbolFilter, setupFilter, sessionFilter, pnlFilter, dateFrom, dateTo, q])

  const sorted = useMemo(() => [...filtered].sort((a, b) => b.closedAt.localeCompare(a.closedAt)), [filtered])

  const [page, setPage] = useState(0)
  const totalPages = Math.max(Math.ceil(sorted.length / PAGE_SIZE), 1)
  const pageData = sorted.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)

  // ---- Atajos de teclado ----
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return
      if (e.key === '/') { e.preventDefault(); const el = document.querySelector('.search-focus') as HTMLInputElement | null; el?.focus() }
      if (e.key === 'n' || e.key === 'N') { e.preventDefault(); setEditing(null); setOpen(true) }
      if (e.key === 'd' || e.key === 'D') {
        e.preventDefault()
        if (selectedIds.size > 0) setDeleting(scopeTrades.find((t) => selectedIds.has(t.id)) ?? null)
        else if (pageData.length > 0) setDeleting(pageData[0])
      }
      if (e.key === 'Escape') { setEditing(null); setOpen(false); setDetail(null) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selectedIds, pageData, scopeTrades, setOpen, setEditing, setDetail, setDeleting])

  const isSelected = (id: string) => selectedIds.has(id)
  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }
  const selectAll = () => {
    const allIds = new Set(pageData.map((t) => t.id))
    if (pageData.every((t) => selectedIds.has(t.id))) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds((prev) => new Set([...prev, ...allIds]))
    }
  }

  function nameOf(id: string) {
    return accounts.find((a) => a.id === id)?.name ?? '—'
  }

  function exportCsv() {
    const lines: string[] = []
    lines.push('closedAt,date,symbol,account,setup,session,direction,pnl,riskDollars,realizedRR,plannedRR,entryPrice,exitPrice,stopLoss,target,size,mae,mfe,exitReason,playbook,emotions,grade,notes')
    for (const t of sorted) {
      const esc = (s: string) => `"${String(s ?? '').replace(/"/g, '""')}"`
      lines.push([
        t.closedAt,
        new Date(t.closedAt).toLocaleDateString('es-ES'),
        t.symbol,
        esc(nameOf(t.accountId)),
        esc(t.setup),
        esc(t.session),
        esc(t.direction ?? ''),
        t.pnl,
        t.riskDollars,
        t.realizedRR ?? '',
        t.plannedRR ?? '',
        t.entryPrice ?? '',
        t.exitPrice ?? '',
        t.stopLoss ?? '',
        t.target ?? '',
        t.size ?? '',
        t.mae ?? '',
        t.mfe ?? '',
        esc(t.exitReason ?? ''),
        esc(t.playbook?.join(';') ?? ''),
        esc(t.emotions?.join(';') ?? ''),
        esc(t.grade ?? ''),
        esc(t.notes ?? ''),
      ].join(','))
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `journal-trades-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  async function onCsvFile(file?: File) {
    if (!file) return
    const accountId = selectedIds.size > 0
      ? scopeTrades.find((t) => selectedIds.has(t.id))?.accountId
      : (accountFilter === 'all' ? accounts[0]?.id ?? '' : accountFilter)
    const text = await file.text()
    const parsed = parseImportCsv(text, accountId || 'all')
    const { trades, noTradeDays } = useStore.getState()
    setCsvImport(parsed.kind === 'eod' ? { ...parsed, ...filterNewEod(parsed, trades, noTradeDays) } : { ...parsed, skipped: 0 })
    if (csvRef.current) csvRef.current.value = ''
  }

  function handleImport(data: unknown) {
    try {
      const { importData } = useStore.getState()
      importData(data)
      setCsvPending(null)
    } catch (e) {
      setCsvError(e instanceof Error ? e.message : 'Archivo no válido.')
    }
  }

  function deleteSelected() {
    const toDelete = scopeTrades.filter((t) => selectedIds.has(t.id))
    setDeleting(toDelete[0] ?? null)
    setBulkDeleting(true)
  }

  function confirmBulkDelete() {
    scopeTrades.filter((t) => selectedIds.has(t.id)).forEach((t) => deleteTrade(t.id))
    setSelectedIds(new Set())
    setBulkDeleting(false)
    setDeleting(null)
  }

  return (
    <section className="space-y-4">
      {/* Encabezado + acciones */}
      <div className="bento p-4">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold tracking-tight">Diario de operaciones</h2>
            <p className="text-sm text-muted">
              {metrics.count} operación{metrics.count !== 1 ? 'es' : ''} ·
              {metrics.wins}G / {metrics.losses}P / {metrics.count - metrics.wins - metrics.losses} BE ·
              {signedMoney0(metrics.totalPnl)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {selectedIds.size > 0 ? (
              <>
                <span className="text-xs text-muted">{
                  selectedIds.size
                } seleccionada{selectedIds.size !== 1 ? 's' : ''}</span>
                <button className="btn btn-danger !text-xs !px-2 !py-1" onClick={deleteSelected}>
                  <Trash2 size={13} /> Eliminar seleccionadas
                </button>
                <button className="btn !text-xs !px-2 !py-1" onClick={() => setSelectedIds(new Set())}>
                  Limpiar selección
                </button>
              </>
            ) : (
              <>
                <button
                  className="btn btn-primary" onClick={() => { setEditing(null); setOpen(true) }}
                >
                  <Plus size={14} /> Registrar operación
                </button>
                <button className="btn" onClick={exportCsv} title="Exportar a CSV">
                  <Download size={14} /> CSV
                </button>
                <button className="btn" onClick={() => csvRef.current?.click()} title="Importar CSV de operaciones">
                  <FileText size={14} />
                </button>
                <input ref={csvRef} type="file" accept=".csv,text/csv" hidden onChange={(e) => void onCsvFile(e.target.files?.[0])} />
                <button className="btn" onClick={() => jsonRef.current?.click()} title="Importar copia de seguridad (JSON)">
                  <Search size={14} />
                </button>
                <input ref={jsonRef} type="file" accept=".json,application/json" hidden onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (!file) return
                  setCsvPending(null)
                  setCsvError('')
                  file.text().then((text) => {
                    try { handleImport(JSON.parse(text)) } catch { setCsvError('No se pudo leer el JSON.') }
                  })
                }} />
              </>
            )}
          </div>
        </div>

        {/* Filtros */}
        <div className="grid gap-3 sm:grid-cols-12">
          <div className="sm:col-span-4">
            <span className="label">Buscar</span>
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input className="input pl-9 search-focus" value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} placeholder="Nombre, notas, símbolo, setup…" />
            </div>
          </div>
          <div className="sm:col-span-2">
            <span className="label">Cuenta</span>
            <select className="input" value={accountFilter} onChange={(e) => { setAccountFilter(e.target.value); setPage(0) }}>
              <option value="all">Todas</option>
              {scopeAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <span className="label">Símbolo</span>
            <select className="input" value={symbolFilter} onChange={(e) => { setSymbolFilter(e.target.value); setPage(0) }}>
              <option value="">Todos</option>
              {symbols.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <span className="label">Setup</span>
            <select className="input" value={setupFilter} onChange={(e) => { setSetupFilter(e.target.value); setPage(0) }}>
              <option value="">Todos</option>
              {setups.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <span className="label">Sesión</span>
            <select className="input" value={sessionFilter} onChange={(e) => { setSessionFilter(e.target.value); setPage(0) }}>
              <option value="">Todas</option>
              {sessions.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <span className="label">Resultado</span>
            <select className="input" value={pnlFilter} onChange={(e) => { setPnlFilter(e.target.value as any); setPage(0) }}>
              <option value="all">Todos</option>
              <option value="win">Ganadoras</option>
              <option value="loss">Perdedoras</option>
              <option value="be">Breakeven</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <span className="label">Desde</span>
            <input className="input" type="date" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPage(0) }} />
          </div>
          <div className="sm:col-span-2">
            <span className="label">Hasta</span>
            <input className="input" type="date" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setPage(0) }} />
          </div>
          <div className="sm:col-span-2 flex items-end">
            <button className="w-full btn" onClick={() => {
              setQ(''); setAccountFilter('all'); setSymbolFilter(''); setSetupFilter(''); setSessionFilter('')
              setPnlFilter('all'); setDateFrom(''); setDateTo(''); setPage(0)
            }}>Limpiar filtros</button>
          </div>
        </div>
        <p className="mt-2 text-xs text-muted">
          {sorted.length} de {scopeTrades.length} operación{scopeTrades.length !== 1 ? 'es' : ''} coinciden con los filtros.
        </p>
      </div>

      {/* Tabla de operaciones */}
      <section className="bento p-4 overflow-x-auto">
        <div className="overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="text-left text-xs text-muted border-b border-line">
              <th className="w-8 pb-3 pr-4">
                {pageData.length > 0 && (
                  <input
                    type="checkbox"
                    checked={pageData.length > 0 && pageData.every((t) => selectedIds.has(t.id))}
                    onChange={selectAll}
                    className="rounded border-line text-ink"
                  />
                )}
              </th>
              <th className="pb-3 pr-4">Fecha</th>
              <th className="pb-3 pr-4">Cuenta</th>
              <th className="pb-3 pr-4">Símbolo</th>
              <th className="pb-3 pr-4">Setup</th>
              <th className="pb-3 pr-4">Sesión</th>
              <th className="pb-3 pr-4 text-right">P&L</th>
              <th className="pb-3 pr-4 text-right">R:R real.</th>
              <th className="pb-3 pr-4 text-right">Riesgo</th>
              <th className="pb-3">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {pageData.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-8 text-center text-sm text-muted">No se encontraron operaciones.</td>
              </tr>
            ) : (
              pageData.map((t) => {
                const accName = nameOf(t.accountId)
                const sel = isSelected(t.id)
                return (
                  <tr key={t.id} className={`border-b border-line hover:bg-bg/50 transition-colors group ${sel ? 'bg-bg/30' : ''}`}>
                    <td className="pb-3 pr-4">
                      <input
                        type="checkbox"
                        checked={sel}
                        onChange={() => toggleSelect(t.id)}
                        className="rounded border-line text-ink"
                      />
                    </td>
                    <td className="pb-3 pr-4 num cursor-pointer" onClick={() => setDetail(t)}>
                      {format(new Date(t.closedAt), 'dd/MM/yyyy', { locale: es })}
                    </td>
                    <td className="pb-3 pr-4 truncate max-w-[140px] cursor-pointer" onClick={() => setDetail(t)}>
                      {accName}
                    </td>
                    <td className="pb-3 pr-4 font-mono font-medium cursor-pointer" onClick={() => setDetail(t)}>
                      {t.symbol}
                    </td>
                    <td className="pb-3 pr-4 truncate max-w-[150px] cursor-pointer" onClick={() => setDetail(t)}>
                      {t.setup || '—'}
                    </td>
                    <td className="pb-3 pr-4 cursor-pointer" onClick={() => setDetail(t)}>
                      {t.session || '—'}
                    </td>
                    <td className={`pb-3 pr-4 num money font-semibold cursor-pointer ${pnlColor(t.pnl)}`} onClick={() => setDetail(t)}>
                      {signedMoney(t.pnl)}
                    </td>
                    <td className="pb-3 pr-4 num text-right cursor-pointer" onClick={() => setDetail(t)}>
                      {t.realizedRR !== null && t.realizedRR !== undefined ? t.realizedRR.toFixed(2) + 'R' : '—'}
                    </td>
                    <td className="pb-3 pr-4 num text-right cursor-pointer" onClick={() => setDetail(t)}>
                      {t.riskDollars > 0 ? money0(t.riskDollars) : '—'}
                    </td>
                    <td className="pb-3 pr-4 text-right">
                      <button className="cursor-pointer p-1 text-muted hover:text-ink" title="Ver detalle" onClick={(e) => { e.stopPropagation(); setDetail(t) }}>
                        <Search size={14} />
                      </button>
                      <button className="ml-1 cursor-pointer p-1 text-muted hover:text-ink" title="Editar" onClick={(e) => { e.stopPropagation(); setEditing(t); setOpen(true) }}>
                        <Edit2 size={14} />
                      </button>
                      <button className="ml-1 cursor-pointer p-1 text-muted hover:text-neg" title="Eliminar" onClick={(e) => { e.stopPropagation(); setDeleting(t) }}>
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
        </div>
        {sorted.length > 0 && (
          <div className="mt-4 flex items-center justify-between">
            <div className="text-xs text-muted">
              Página {page + 1} de {totalPages} · {pageData.length} operación{pageData.length !== 1 ? 'es' : ''}
            </div>
            <div className="flex gap-1">
              <button
                disabled={page === 0}
                className="cursor-pointer rounded-lg border border-line bg-white px-2.5 py-1 text-xs ${page === 0 ? 'text-muted' : 'text-ink hover:bg-bg'}"
                onClick={() => setPage(page - 1)}
              >
                <ChevronLeft size={13} />
              </button>
              <button
                disabled={page >= totalPages - 1}
                className="cursor-pointer rounded-lg border border-line bg-white px-2.5 py-1 text-xs ${page >= totalPages - 1 ? 'text-muted' : 'text-ink hover:bg-bg'}"
                onClick={() => setPage(page + 1)}
              >
                <ChevronRight size={13} />
              </button>
            </div>
          </div>
        )}
      </section>

      {open && (
        <RegisterTradeModal onClose={() => setOpen(false)} trade={editing} />
      )}
      {detail && (
        <TradeDetail trade={detail} onClose={() => setDetail(null)} />
      )}
      {deleting && !bulkDeleting && (
        <ConfirmDialog
          title="Eliminar operación"
          message={`Se eliminará la operación ${deleting.symbol} de ${signedMoney(deleting.pnl)}.`}
          onConfirm={() => { deleteTrade(deleting.id); setDeleting(null) }}
          onClose={() => setDeleting(null)}
        />
      )}
      {bulkDeleting && (
        <ConfirmDialog
          title="Eliminar operaciones seleccionadas"
          message={`Se eliminarán ${selectedIds.size} operación{selectedIds.size !== 1 ? 'es' : ''}. Esta acción no se puede deshacer.`}
          onConfirm={confirmBulkDelete}
          onClose={() => setBulkDeleting(false)}
        />
      )}
      {csvPending !== null && (
        <ConfirmDialog
          title="Importar datos"
          message="Esto reemplazará todas las cuentas y operaciones actuales por las del archivo. ¿Continuar?"
          confirmLabel="Importar"
          onConfirm={() => handleImport(csvPending)}
          onClose={() => setCsvPending(null)}
        />
      )}
      {csvError && (
        <div className="bento p-4">
          <p className="text-sm text-neg">{csvError}</p>
          <button className="btn mt-2" onClick={() => setCsvError('')}>Cerrar</button>
        </div>
      )}
      {csvImport && (
        <Modal title="Importar CSV" onClose={() => setCsvImport(null)}>
          <p className="text-sm">
            {csvImport.trades.length + csvImport.noTradeDays.length > 0
              ? `Se importarán ${csvImport.trades.length} ${csvImport.kind === 'eod' ? 'registros diarios' : 'operaciones'}${csvImport.noTradeDays.length ? ` y ${csvImport.noTradeDays.length} días sin operar` : ''} en la cuenta seleccionada.`
              : 'No hay nada nuevo que importar.'}
          </p>
          {csvImport.skipped > 0 && <p className="mt-1 text-xs text-muted">{csvImport.skipped} ya existían en la cuenta y se omiten.</p>}
          {csvImport.errors.length > 0 && (
            <ul className="mt-2 max-h-32 list-disc overflow-y-auto pl-5 text-xs text-neg">
              {csvImport.errors.slice(0, 20).map((e) => <li key={e}>{e}</li>)}
            </ul>
          )}
          <div className="mt-4 flex justify-end gap-2">
            <button className="btn" onClick={() => setCsvImport(null)}>Cancelar</button>
            <button
              className="btn btn-primary" disabled={csvImport.trades.length + csvImport.noTradeDays.length === 0}
              onClick={() => {
                if (csvImport.trades.length) addTrades(csvImport.trades)
                if (csvImport.noTradeDays.length) addNoTradeDays(csvImport.noTradeDays)
                setCsvImport(null); setOpen(false)
              }}
            >
              Importar
            </button>
          </div>
        </Modal>
      )}
    </section>
  )
}
