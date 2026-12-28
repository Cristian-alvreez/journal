import { Plus, X } from 'lucide-react'
import { ASSET_TYPES, GRADES, SESSIONS, TRADE_TYPES } from '../../lib/crt'
import { derive, shown, type FillRow, type TradeForm } from './formState'
import { sessionFromTime } from '../../lib/tradeCalc'
import { useStore } from '../../store'
import type { Grade, RevengeState } from '../../types'
import { Field } from '../Modal'
import { Card, NumField, Seg, TagPicker } from './ui'

export type SetForm = (patch: Partial<TradeForm>) => void
interface P { f: TradeForm; set: SetForm }

export function DataCard({ f, set }: P) {
  const accounts = useStore((s) => s.accounts)
  const group = (mode: 'live' | 'sim') => accounts.filter((a) => a.mode === mode)

  return (
    <Card title="Datos de la operación">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Símbolo">
          <input className="input" list="symbols" value={f.symbol} onChange={(e) => set({ symbol: e.target.value })} />
          <datalist id="symbols"><option value="MNQ" /><option value="ES" /><option value="NQ" /><option value="MES" /></datalist>
        </Field>
        <Field label="Fecha">
          <input className="input num" type="date" value={f.date} onChange={(e) => set({ date: e.target.value })} />
        </Field>
        <Field label="Tipo de activo">
          <select className="input" value={f.assetType} onChange={(e) => set({ assetType: e.target.value })}>
            {ASSET_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Tipo de operación">
          <select className="input" value={f.tradeType} onChange={(e) => set({ tradeType: e.target.value })}>
            {TRADE_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </Field>
        <div>
          <span className="label mb-1 block">Dirección</span>
          <Seg label="Dirección" value={f.direction} onChange={(direction) => set({ direction })}
            options={[{ value: 'long', label: 'Long', tone: 'pos' }, { value: 'short', label: 'Short', tone: 'neg' }]} />
        </div>
        <Field label="Sesión">
          <select className="input" value={f.session} onChange={(e) => set({ session: e.target.value, sessionTouched: true })}>
            {SESSIONS.map((s) => <option key={s}>{s}</option>)}
          </select>
        </Field>
        <div>
          <span className="label mb-1 block">¿Seguí mi plan?</span>
          <Seg<boolean> label="Seguí mi plan" value={f.followedPlan} onChange={(followedPlan) => set({ followedPlan })}
            options={[{ value: true, label: 'Sí', tone: 'pos' }, { value: false, label: 'No', tone: 'neg' }]} />
        </div>
        <div className="sm:col-span-2">
          <Field label="Cuenta">
            <select className="input" value={f.accountId} onChange={(e) => set({ accountId: e.target.value })}>
              {(['live', 'sim'] as const).map((m) => group(m).length > 0 && (
                <optgroup key={m} label={m === 'live' ? 'Dinero real' : 'Dinero simulado'}>
                  {group(m).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </optgroup>
              ))}
            </select>
          </Field>
        </div>
      </div>
    </Card>
  )
}

function FillList({ title, rows, onChange }: { title: string; rows: FillRow[]; onChange: (r: FillRow[]) => void }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="label">{title}</span>
        <button type="button" className="btn !px-2 !py-0.5 text-xs" onClick={() => onChange([...rows, { price: '', size: '' }])}>
          <Plus size={12} /> {title === 'Parciales' ? 'Parcial' : 'Añadido'}
        </button>
      </div>
      {rows.map((r, i) => (
        <div key={i} className="mb-1.5 flex items-center gap-2">
          <input className="input num" type="number" step="any" placeholder="Precio" aria-label={`${title} ${i + 1} precio`} value={r.price}
            onChange={(e) => onChange(rows.map((x, j) => (j === i ? { ...x, price: e.target.value } : x)))} />
          <input className="input num" type="number" step="any" placeholder="Tamaño" aria-label={`${title} ${i + 1} tamaño`} value={r.size}
            onChange={(e) => onChange(rows.map((x, j) => (j === i ? { ...x, size: e.target.value } : x)))} />
          <button type="button" aria-label="Quitar" className="cursor-pointer rounded-md p-1.5 text-muted hover:bg-neg-soft hover:text-neg" onClick={() => onChange(rows.filter((_, j) => j !== i))}>
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  )
}

export function ExecutionCard({ f, set, advanced }: P & { advanced: boolean }) {
  const settings = useStore((s) => s.recordSettings)
  const d = derive(f)

  return (
    <Card title="Ejecución">
      <div className="grid gap-3 sm:grid-cols-3">
        <NumField label="Precio de entrada" value={f.entryPrice} onChange={(v) => set({ entryPrice: v })} />
        <NumField label="Precio de salida" value={f.exitPrice} onChange={(v) => set({ exitPrice: v })} />
        <NumField label="Stop Loss" value={f.stopLoss} onChange={(v) => set({ stopLoss: v })} />
        <NumField label="Objetivo" value={f.target} onChange={(v) => set({ target: v })} />
        <NumField label="Tamaño / cantidad" value={f.size} onChange={(v) => set({ size: v })} />
        <NumField label="Riesgo ($)" value={shown(f.riskTouched, f.risk, d.risk)} auto={!f.riskTouched && d.risk !== null}
          onChange={(v) => set({ risk: v, riskTouched: v !== '' })} />
        <NumField label="P&L ($)" value={shown(f.pnlTouched, f.pnl, d.pnl)} auto={!f.pnlTouched && d.pnl !== null}
          onChange={(v) => set({ pnl: v, pnlTouched: v !== '' })} />
        <NumField label="R:R previsto" value={shown(f.plannedTouched, f.plannedRR, d.plannedRR)} auto={!f.plannedTouched && d.plannedRR !== null}
          onChange={(v) => set({ plannedRR: v, plannedTouched: v !== '' })} />
        <NumField label="R:R realizado" value={shown(f.realizedTouched, f.realizedRR, d.realizedRR)} auto={!f.realizedTouched && d.realizedRR !== null}
          onChange={(v) => set({ realizedRR: v, realizedTouched: v !== '' })} />
        <Field label="Hora de entrada (NY)">
          <input className="input num" type="time" value={f.entryTime}
            onChange={(e) => {
              const s = sessionFromTime(e.target.value)
              set({ entryTime: e.target.value, ...(!f.sessionTouched && s ? { session: s } : {}) })
            }} />
        </Field>
        <Field label="Hora de salida (NY)">
          <input className="input num" type="time" value={f.exitTime} onChange={(e) => set({ exitTime: e.target.value })} />
        </Field>
      </div>

      {advanced && (
        <div className="mt-4 space-y-4 border-t border-line pt-4">
          {settings.showScaling && (
            <div className="grid gap-4 sm:grid-cols-2">
              <FillList title="Parciales" rows={f.partials} onChange={(partials) => set({ partials })} />
              <FillList title="Añadidos" rows={f.adds} onChange={(adds) => set({ adds })} />
            </div>
          )}
          {settings.showMaeMfe && (
            <div className="grid gap-3 sm:grid-cols-3">
              <NumField label="MAE ($)" value={f.mae} onChange={(mae) => set({ mae })} placeholder="Opcional" />
              <NumField label="MFE ($)" value={f.mfe} onChange={(mfe) => set({ mfe })} placeholder="Opcional" />
            </div>
          )}
        </div>
      )}

      <div className="mt-4 border-t border-line pt-4">
        <TagPicker group="exitReasons" label="Motivo de salida" single selected={f.exitReason} onChange={(exitReason) => set({ exitReason })} />
      </div>
    </Card>
  )
}

export function PlaybookCards({ f, set }: P) {
  return (
    <>
      <Card title="Playbook (CRT)">
        <TagPicker group="playbook" selected={f.playbook} onChange={(playbook) => set({ playbook })} />
      </Card>
      <Card title="Objetivo de liquidez">
        <TagPicker group="liquidity" selected={f.liquidity} onChange={(liquidity) => set({ liquidity })} />
      </Card>
    </>
  )
}

export function CrtBreakdownCard({ f, set }: P) {
  return (
    <Card title="Desglose CRT">
      <div className="space-y-4">
        <TagPicker group="confluences" label="Confluencias" selected={f.confluences} onChange={(confluences) => set({ confluences })} />
        <TagPicker group="confirmations" label="Confirmaciones" selected={f.confirmations} onChange={(confirmations) => set({ confirmations })} />
        <TagPicker group="context" label="Contexto CRT" selected={f.context} onChange={(context) => set({ context })} />
      </div>
    </Card>
  )
}

const REVENGE: { value: RevengeState; label: string; tone?: 'pos' | 'neg' }[] = [
  { value: 'none', label: 'No es de venganza', tone: 'pos' },
  { value: 'possible', label: 'Posible venganza' },
  { value: 'revenge', label: 'Venganza', tone: 'neg' },
]

export function PsychologyCards({ f, set }: P) {
  return (
    <>
      <Card title="Entrada tras una pérdida">
        <Seg label="Entrada tras una pérdida" value={f.revenge} onChange={(revenge) => set({ revenge })} options={REVENGE} />
      </Card>
      <Card title="Emociones y psicología">
        <div className="space-y-4">
          <TagPicker group="emotionsPos" label="Positivas" tone="pos" selected={f.emotions} onChange={(emotions) => set({ emotions })} />
          <TagPicker group="emotionsNeg" label="Negativas" tone="neg" selected={f.emotions} onChange={(emotions) => set({ emotions })} />
        </div>
      </Card>
    </>
  )
}

export function GradeNotesCards({ f, set }: P) {
  return (
    <>
      <Card title="Rendimiento">
        <div className="flex gap-2" role="group" aria-label="Calificación">
          {GRADES.map((g: Grade) => (
            <button
              key={g} type="button" aria-pressed={f.grade === g} onClick={() => set({ grade: f.grade === g ? null : g })}
              className={`num size-10 cursor-pointer rounded-lg border text-sm font-semibold ${
                f.grade === g ? 'border-ink bg-ink text-white' : 'border-line bg-white hover:bg-bg'
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      </Card>
      <Card title="Notas">
        <textarea
          className="input min-h-28 resize-y" value={f.notes} onChange={(e) => set({ notes: e.target.value })}
          placeholder="Lectura del rango, por qué entré, qué aprendí…"
        />
      </Card>
    </>
  )
}
