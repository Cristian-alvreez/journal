import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { pnlColor, signedMoney0 } from '../lib/format'
import { useStore } from '../store'
import type { Account, AccountStatus } from '../types'
import { AccountModal } from './AccountModal'
import { ConfirmDialog } from './Modal'

const BADGE: Record<AccountStatus, { label: string; cls: string }> = {
  active: { label: 'ACTIVA', cls: 'bg-bg text-muted' },
  passed: { label: 'SUPERADA', cls: 'bg-pos-soft text-pos' },
  failed: { label: 'FALLIDA', cls: 'bg-neg-soft text-neg' },
  funded: { label: 'FONDEADA', cls: 'bg-ink text-white' },
}

export function AccountsSidebar() {
  const { accounts, trades, mode, setMode, selected, selectAccount, deleteAccount } = useStore()
  const [editing, setEditing] = useState<Account | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Account | null>(null)

  const list = useMemo(() => {
    const pnlByAccount = new Map<string, number>()
    for (const t of trades) pnlByAccount.set(t.accountId, (pnlByAccount.get(t.accountId) ?? 0) + t.pnl)
    return accounts.filter((a) => a.mode === mode).map((a) => ({ account: a, pnl: pnlByAccount.get(a.id) ?? 0 }))
  }, [accounts, trades, mode])

  const totalPnl = list.reduce((s, x) => s + x.pnl, 0)
  const row = (active: boolean) =>
    `flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left ${
      active ? 'bg-bg ring-1 ring-line' : 'hover:bg-bg/70'
    }`

  return (
    <aside className="bento flex flex-col gap-1 !p-3 lg:sticky lg:top-4 lg:max-h-[calc(100vh-5.5rem)] lg:min-h-[28rem]">
      <div className="flex items-center justify-between px-2 pb-1 pt-1">
        <h2 className="eyebrow">Mesa</h2>
        <button className="inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-xs text-muted hover:bg-bg hover:text-ink" onClick={() => setEditing('new')}>
          <Plus size={12} /> Nueva cuenta
        </button>
      </div>

      <div className="min-h-0 flex-1 space-y-0.5 overflow-y-auto">
        <button className={row(selected === 'all')} onClick={() => selectAccount('all')}>
          <span className="min-w-0 flex-1 truncate text-sm font-medium">Todas las cuentas</span>
          <span className={`num money text-sm font-semibold ${pnlColor(totalPnl)}`}>{signedMoney0(totalPnl)}</span>
        </button>

        {list.map(({ account: a, pnl }) => (
          <div key={a.id} className="group relative">
            <button className={row(selected === a.id)} onClick={() => selectAccount(a.id)}>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{a.name}</span>
                <span className={`mt-0.5 inline-block rounded px-1.5 py-px text-[9px] font-semibold tracking-wide ${BADGE[a.status].cls}`}>
                  {BADGE[a.status].label}
                </span>
              </span>
              <span className={`num money text-sm font-semibold group-hover:opacity-0 ${pnlColor(pnl)}`}>{signedMoney0(pnl)}</span>
            </button>
            <div className="absolute right-2 top-1/2 flex -translate-y-1/2 gap-0.5 opacity-0 focus-within:opacity-100 group-hover:opacity-100">
              <button className="rounded-md p-1.5 text-muted hover:bg-white hover:text-ink" aria-label={`Editar ${a.name}`} onClick={() => setEditing(a)}>
                <Pencil size={13} />
              </button>
              <button className="rounded-md p-1.5 text-muted hover:bg-neg-soft hover:text-neg" aria-label={`Eliminar ${a.name}`} onClick={() => setDeleting(a)}>
                <Trash2 size={13} />
              </button>
            </div>
          </div>
        ))}

        {list.length === 0 && (
          <p className="px-3 py-4 text-sm text-muted">No hay cuentas en este modo. Crea la primera con “Nueva cuenta”.</p>
        )}
      </div>

      <div className="mt-2 inline-flex self-start rounded-full border border-line bg-white p-0.5" role="group" aria-label="Modo">
        {(['live', 'sim'] as const).map((m) => (
          <button
            key={m} onClick={() => setMode(m)} aria-pressed={mode === m}
            className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium ${mode === m ? 'bg-ink text-white' : 'text-muted hover:text-ink'}`}
          >
            {m === 'live' ? 'Dinero real' : 'Dinero simulado'}
          </button>
        ))}
      </div>

      {editing && <AccountModal account={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <ConfirmDialog
          title="Eliminar cuenta"
          message={`Se eliminará “${deleting.name}” y todas sus operaciones. Esta acción no se puede deshacer.`}
          onConfirm={() => deleteAccount(deleting.id)}
          onClose={() => setDeleting(null)}
        />
      )}
    </aside>
  )
}
