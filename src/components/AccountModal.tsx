import { useState, type FormEvent } from 'react'
import { useStore } from '../store'
import type { Account, AccountStatus, Mode } from '../types'
import { Field, Modal } from './Modal'

export const STATUS_LABEL: Record<AccountStatus, string> = {
  active: 'Activa', passed: 'Superada', failed: 'Fallida', funded: 'Fondeada',
}

export function AccountModal({ account, onClose }: { account?: Account; onClose: () => void }) {
  const { mode: activeMode, addAccount, updateAccount } = useStore()
  const [name, setName] = useState(account?.name ?? '')
  const [balance, setBalance] = useState(String(account?.initialBalance ?? 50000))
  const [mode, setMode] = useState<Mode>(account?.mode ?? activeMode)
  const [status, setStatus] = useState<AccountStatus>(account?.status ?? 'active')
  const [error, setError] = useState('')

  function submit(e: FormEvent) {
    e.preventDefault()
    const initialBalance = Number(balance)
    if (!name.trim()) return setError('Ponle un nombre a la cuenta.')
    if (!Number.isFinite(initialBalance) || initialBalance < 0) return setError('Saldo inicial no válido.')
    const data = { name: name.trim(), initialBalance, mode, status }
    if (account) updateAccount(account.id, data)
    else addAccount(data)
    onClose()
  }

  return (
    <Modal title={account ? 'Editar cuenta' : 'Nueva cuenta'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <Field label="Nombre">
          <input className="input" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Topstep 50K" />
        </Field>
        <Field label="Saldo inicial (USD)">
          <input className="input num" type="number" min="0" step="any" value={balance} onChange={(e) => setBalance(e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Modo">
            <select className="input" value={mode} onChange={(e) => setMode(e.target.value as Mode)}>
              <option value="live">Dinero real</option>
              <option value="sim">Dinero simulado</option>
            </select>
          </Field>
          <Field label="Estado">
            <select className="input" value={status} onChange={(e) => setStatus(e.target.value as AccountStatus)}>
              {(Object.keys(STATUS_LABEL) as AccountStatus[]).map((s) => (
                <option key={s} value={s}>{STATUS_LABEL[s]}</option>
              ))}
            </select>
          </Field>
        </div>
        {error && <p className="text-sm text-neg">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn" onClick={onClose}>Cancelar</button>
          <button type="submit" className="btn btn-primary">{account ? 'Guardar' : 'Crear cuenta'}</button>
        </div>
      </form>
    </Modal>
  )
}
