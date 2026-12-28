import { useStore } from '../../store'
import { Field } from '../Modal'
import { Card, TagPicker } from './ui'

export interface NoTradeState {
  accountId: string
  date: string
  reason: string[]
  note: string
}

export function NoTradeForm({ s, set }: { s: NoTradeState; set: (p: Partial<NoTradeState>) => void }) {
  const accounts = useStore((st) => st.accounts)
  return (
    <>
      <Card title="Día sin operar">
        <p className="mb-3 text-sm text-muted">
          Se guarda como registro aparte: no cuenta como operación ganada ni perdida y no altera ninguna estadística.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Cuenta">
            <select className="input" value={s.accountId} onChange={(e) => set({ accountId: e.target.value })}>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </Field>
          <Field label="Fecha">
            <input className="input num" type="date" value={s.date} onChange={(e) => set({ date: e.target.value })} />
          </Field>
        </div>
      </Card>
      <Card title="Motivo">
        <TagPicker group="noTradeReasons" single selected={s.reason} onChange={(reason) => set({ reason })} />
      </Card>
      <Card title="Notas">
        <textarea
          className="input min-h-28 resize-y" value={s.note} onChange={(e) => set({ note: e.target.value })}
          placeholder="¿Qué viste en el rango? ¿Por qué decidiste no operar?"
        />
      </Card>
    </>
  )
}
