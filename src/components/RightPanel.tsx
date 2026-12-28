import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { Check, ChevronRight, Plus, Trash2, X, Pencil } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { pnlColor, signedMoney, signedMoney0 } from '../lib/format'
import { computeMetrics } from '../lib/metrics'
import { sessionFromTime } from '../lib/tradeCalc'
import { useUI, type SectionId } from '../lib/ui'
import { useScope } from '../lib/useScope'
import { CHECKLIST_ITEMS, isCheckedToday, useStore } from '../store'
import type { NoTradeDay, TagGroup, Trade } from '../types'
import { ConfirmDialog } from './Modal'
import { RegisterTradeModal } from './trade/RegisterTradeModal'

const TAG_GROUPS: { key: TagGroup; label: string }[] = [
  { key: 'playbook', label: 'Playbooks' },
  { key: 'liquidity', label: 'Liquidez' },
  { key: 'confluences', label: 'Confluencias' },
  { key: 'confirmations', label: 'Confirmaciones' },
  { key: 'context', label: 'Contexto' },
  { key: 'emotionsPos', label: 'Emociones (+)' },
  { key: 'emotionsNeg', label: 'Emociones (–)' },
  { key: 'exitReasons', label: 'Motivos de salida' },
  { key: 'noTradeReasons', label: 'Motivos no operar' },
]

function Collapsible({ id, title, count, children }: { id: SectionId; title: string; count?: string; children: ReactNode }) {
  const open = useUI((s) => s.sections[id])
  const toggle = useUI((s) => s.toggleSection)
  return (
    <section id={id} className="border-b border-line py-3 first:pt-0 last:border-b-0 last:pb-0">
      <button
        onClick={() => toggle(id)} aria-expanded={open}
        className="eyebrow flex w-full cursor-pointer items-center gap-1.5 text-left hover:text-ink"
      >
        <ChevronRight size={13} className={`transition-transform ${open ? 'rotate-90' : ''}`} />
        {title}{count && <span className="num normal-case tracking-normal">{count}</span>}
      </button>
      {open && <div className="mt-3 pl-[19px]">{children}</div>}
    </section>
  )
}

const PLAN = [
  'Marca el rango de la vela HTF (high / low).',
  'Espera el sweep de un extremo del rango.',
  'Confirma: cierre dentro del rango + displacement.',
  'Entrada a favor del regreso; objetivo = lado opuesto.',
]

function nySession(): string {
  const t = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date())
  return sessionFromTime(t === '24:00' ? '00:00' : t) ?? 'Sin sesión'
}

function SessionInfo() {
  const { scopeTrades } = useScope()
  const today = useMemo(() => {
    const key = format(new Date(), 'yyyy-MM-dd')
    return computeMetrics(scopeTrades.filter((t) => format(new Date(t.closedAt), 'yyyy-MM-dd') === key))
  }, [scopeTrades])
  return (
    <dl className="num space-y-1.5 text-sm">
      <div className="flex justify-between"><dt className="text-muted">Sesión actual (NY)</dt><dd className="font-medium">{nySession()}</dd></div>
      <div className="flex justify-between"><dt className="text-muted">Operaciones hoy</dt><dd className="font-medium">{today.count}</dd></div>
      <div className="flex justify-between"><dt className="text-muted">P&amp;L hoy</dt><dd className={`money font-semibold ${pnlColor(today.totalPnl)}`}>{signedMoney0(today.totalPnl)}</dd></div>
    </dl>
  )
}

function Checklist() {
  const { checklist, toggleCheck } = useStore()
  return (
    <ul className="space-y-0.5">
      {CHECKLIST_ITEMS.map((i) => {
        const on = isCheckedToday(checklist, i.id)
        return (
          <li key={i.id}>
            <button
              role="checkbox" aria-checked={on} onClick={() => toggleCheck(i.id)}
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-left text-sm hover:bg-bg"
            >
              <span className={`flex size-4.5 shrink-0 items-center justify-center rounded-md border ${on ? 'border-ink bg-ink text-white' : 'border-line bg-white'}`}>
                {on && <Check size={12} strokeWidth={3} />}
              </span>
              <span className={on ? 'text-muted line-through' : ''}>{i.label}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

function NoTradeDaysList() {
  const { noTradeDays, deleteNoTradeDay, accounts, mode, selected } = useStore()
  const scopeIds = new Set(accounts.filter((a) => a.mode === mode && (selected === 'all' || a.id === selected)).map((a) => a.id))
  const days = noTradeDays.filter((d) => scopeIds.has(d.accountId)).sort((a, b) => b.date.localeCompare(a.date))
  const [deleting, setDeleting] = useState<NoTradeDay | null>(null)

  const nameOf = (id: string) => accounts.find((a) => a.id === id)?.name ?? ''

  return (
    <section className="bento !p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="eyebrow">Días sin operar</h2>
      </div>
      {days.length === 0 ? (
        <p className="py-4 text-sm text-muted">No hay días sin operar registrados.</p>
      ) : (
        <ul className="space-y-1">
          {days.map((d) => (
            <li key={d.id} className="group flex items-center gap-2 rounded-xl border border-line bg-white px-3 py-2">
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-bold">{format(new Date(d.date), 'dd/MM/yyyy', { locale: es })}</div>
                <div className="truncate text-[11px] text-muted">{d.reason || '—'} {nameOf(d.accountId) && `· ${nameOf(d.accountId)}`}</div>
                {d.note && <div className="text-[11px] text-muted truncate max-w-[200px]">{d.note}</div>}
              </div>
              <button
                className="rounded-md p-1 text-muted opacity-0 hover:bg-neg-soft hover:text-neg group-hover:opacity-100"
                aria-label="Eliminar día sin operar" onClick={() => setDeleting(d)}
              >
                <Trash2 size={13} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {deleting && (
        <ConfirmDialog
          title="Eliminar día sin operar"
          message={`Se eliminará el día sin operar del ${format(new Date(deleting.date), 'dd/MM/yyyy', { locale: es })}.`}
          onConfirm={() => { deleteNoTradeDay(deleting.id); setDeleting(null) }}
          onClose={() => setDeleting(null)}
        />
      )}
    </section>
  )
}

function TagManager() {
  const { tags, addTag, removeTag } = useStore()
  const [editingGroup, setEditingGroup] = useState<TagGroup | null>(null)
  const [drafts, setDrafts] = useState<Record<TagGroup, string>>({} as Record<TagGroup, string>)

  return (
    <section className="bento !p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="eyebrow">Gestor de etiquetas</h2>
        <span className="text-xs text-muted">CRT</span>
      </div>
      <div className="space-y-2">
        {TAG_GROUPS.map(({ key, label }) => {
          const isEditing = editingGroup === key
          const draft = drafts[key] ?? ''
          const options = tags[key]
          return (
            <div key={key} className="border-b border-line/50 pb-2">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-medium text-muted">{label}</span>
                {isEditing ? (
                  <button className="text-xs text-neg hover:bg-neg-soft rounded p-1" onClick={() => setEditingGroup(null)}>
                    <X size={12} />
                  </button>
                ) : (
                  <button className="text-xs text-muted hover:text-ink" onClick={() => setEditingGroup(key)}>
                    <Pencil size={12} />
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {options.map((o) => (
                  <span key={o} className="inline-flex items-center">
                    <button
                      type="button" onClick={() => removeTag(key, o)}
                      className="-ml-1.5 mt-[-2px] size-3 cursor-pointer rounded-full bg-neg text-white"
                    >
                      <X size={8} className="mx-auto" />
                    </button>
                    <span className="pill bg-ink/5 text-ink border border-line text-[10px] px-2 py-0.5">{o}</span>
                  </span>
                ))}
              </div>
              {isEditing && (
                <div className="flex gap-1">
                  <input
                    className="input !text-xs !py-1.5 flex-1"
                    value={draft}
                    placeholder="Nueva etiqueta…"
                    onChange={(e) => setDrafts((d) => ({ ...d, [key]: e.target.value }))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') { e.preventDefault(); addTag(key, draft); setDrafts((d) => ({ ...d, [key]: '' })); setEditingGroup(null) }
                    }}
                  />
                  <button
                    className="btn btn-primary !text-xs !px-2 !py-1.5"
                    disabled={!draft.trim()}
                    onClick={() => { addTag(key, draft); setDrafts((d) => ({ ...d, [key]: '' })); setEditingGroup(null) }}
                  >
                    Añadir
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}

function RecentTrades() {
  const { scopeTrades } = useScope()
  const { accounts, selected, mode, deleteTrade, noTradeDays } = useStore()
  const [adding, setAdding] = useState(false)
  const [deleting, setDeleting] = useState<Trade | null>(null)
  const hasAccounts = accounts.some((a) => a.mode === mode)
  const recent = [...scopeTrades].sort((a, b) => b.closedAt.localeCompare(a.closedAt)).slice(0, 8)
  const nameOf = (id: string) => accounts.find((a) => a.id === id)?.name ?? ''
  const scopeIds = new Set(accounts.filter((a) => a.mode === mode && (selected === 'all' || a.id === selected)).map((a) => a.id))
  const idleDays = noTradeDays.filter((d) => scopeIds.has(d.accountId)).length

  return (
    <section className="bento !p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="eyebrow">Operaciones recientes</h2>
        <button className="btn btn-primary !rounded-full !py-1 text-xs" disabled={!hasAccounts} onClick={() => setAdding(true)}>
          <Plus size={13} /> Registrar operación
        </button>
      </div>
      {recent.length === 0 ? (
        <p className="py-4 text-sm text-muted">Sin operaciones todavía.</p>
      ) : (
        <ul className="space-y-1.5">
          {recent.map((t) => (
            <li key={t.id} className="group flex items-center gap-2 rounded-xl border border-line bg-white px-3 py-2">
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-bold">{t.symbol}</div>
                <div className="truncate text-[11px] text-muted">
                  {[t.setup, selected === 'all' ? nameOf(t.accountId) : ''].filter(Boolean).join(' · ') || (t.source === 'eod' ? 'Resumen EOD' : '—')}
                </div>
              </div>
              <div className="text-right">
                <div className={`num money text-sm font-semibold ${pnlColor(t.pnl)}`}>{signedMoney(t.pnl)}</div>
                <div className="num text-[11px] text-muted">{format(new Date(t.closedAt), 'dd/MM HH:mm')}</div>
              </div>
              <button
                className="rounded-md p-1 text-muted opacity-0 hover:bg-neg-soft hover:text-neg focus:opacity-100 group-hover:opacity-100"
                aria-label="Eliminar operación" onClick={() => setDeleting(t)}
              >
                <Trash2 size={13} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {idleDays > 0 && (
        <p className="num mt-3 border-t border-line pt-3 text-xs text-muted">
          {idleDays} {idleDays === 1 ? 'día sin operar' : 'días sin operar'} (no cuentan en las estadísticas)
        </p>
      )}
      {adding && <RegisterTradeModal onClose={() => setAdding(false)} />}
      {deleting && (
        <ConfirmDialog
          title="Eliminar operación"
          message={`Se eliminará la operación ${deleting.symbol} de ${signedMoney(deleting.pnl)}.`}
          onConfirm={() => deleteTrade(deleting.id)}
          onClose={() => setDeleting(null)}
        />
      )}
    </section>
  )
}

export function RightPanel() {
  const checklist = useStore((s) => s.checklist)
  const done = CHECKLIST_ITEMS.filter((i) => isCheckedToday(checklist, i.id)).length

  return (
    <aside className="space-y-4">
      <div className="bento !p-4">
        <Collapsible id="plan" title="El plan">
          <ol className="list-decimal space-y-1 pl-4 text-sm text-ink/80">{PLAN.map((p) => <li key={p}>{p}</li>)}</ol>
        </Collapsible>
        <Collapsible id="checklist" title="Checklist" count={` (${done}/${CHECKLIST_ITEMS.length})`}><Checklist /></Collapsible>
        <Collapsible id="session" title="Sesión"><SessionInfo /></Collapsible>
      </div>
      <NoTradeDaysList />
      <TagManager />
      <RecentTrades />
    </aside>
  )
}
