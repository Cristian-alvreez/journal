import { Check, Pencil, Plus, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useStore } from '../../store'
import type { TagGroup } from '../../types'

export function Card({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="card p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  )
}

export function Seg<T extends string | boolean>({ value, options, onChange, label }: {
  value: T | null
  options: { value: T; label: string; tone?: 'pos' | 'neg' }[]
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div className="inline-flex rounded-lg border border-line bg-bg p-0.5" role="group" aria-label={label}>
      {options.map((o) => {
        const on = o.value === value
        const tone = on && o.tone === 'pos' ? 'text-pos' : on && o.tone === 'neg' ? 'text-neg' : ''
        return (
          <button
            key={String(o.value)} type="button" onClick={() => onChange(o.value)} aria-pressed={on}
            className={`cursor-pointer rounded-md px-3 py-1 text-sm font-medium ${
              on ? `bg-white shadow-sm ${tone || 'text-ink'}` : 'text-muted hover:text-ink'
            }`}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

/** Campo numérico con etiqueta; `auto` marca que el valor está calculado. */
export function NumField({ label, value, onChange, auto, placeholder, step = 'any', suffix }: {
  label: string
  value: string
  onChange: (v: string) => void
  auto?: boolean
  placeholder?: string
  step?: string
  suffix?: string
}) {
  return (
    <label className="block">
      <span className="label mb-1 flex items-center gap-1.5">
        {label}
        {auto && <span className="rounded bg-accent/10 px-1 text-[10px] font-medium text-accent">auto</span>}
      </span>
      <div className="relative">
        <input
          className="input num" type="number" step={step} value={value} placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
        {suffix && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">{suffix}</span>}
      </div>
    </label>
  )
}

/**
 * Chips seleccionables (clic o Cmd/Ctrl+clic: ambos alternan) con catálogo editable.
 * `single` = selección única (p. ej. motivo de salida).
 */
export function TagPicker({ group, selected, onChange, single, tone, label }: {
  group: TagGroup
  selected: string[]
  onChange: (next: string[]) => void
  single?: boolean
  tone?: 'pos' | 'neg'
  label?: string
}) {
  const options = useStore((s) => s.tags[group])
  const { addTag, removeTag } = useStore()
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')

  function toggle(o: string) {
    if (selected.includes(o)) onChange(selected.filter((x) => x !== o))
    else onChange(single ? [o] : [...selected, o])
  }
  function commit() {
    const v = draft.trim()
    if (v) {
      addTag(group, v)
      if (!selected.includes(v)) onChange(single ? [v] : [...selected, v])
    }
    setDraft(''); setAdding(false)
  }
  const on = tone === 'neg' ? 'border-neg bg-neg-soft text-neg' : tone === 'pos' ? 'border-pos bg-pos-soft text-pos' : 'border-ink bg-ink text-white'

  return (
    <div>
      {label && (
        <div className="mb-1.5 flex items-center justify-between">
          <span className="label">{label}</span>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-1.5">
        {options.map((o) => (
          <span key={o} className="inline-flex items-center">
            <button
              type="button" aria-pressed={selected.includes(o)} onClick={() => toggle(o)}
              className={`cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium ${
                selected.includes(o) ? on : 'border-line bg-white text-ink hover:bg-bg'
              }`}
            >
              {o}
            </button>
            {editing && (
              <button
                type="button" aria-label={`Quitar ${o} del catálogo`} onClick={() => removeTag(group, o)}
                className="-ml-1.5 mt-[-14px] size-4 cursor-pointer rounded-full bg-neg text-white"
              >
                <X size={10} className="mx-auto" />
              </button>
            )}
          </span>
        ))}
        {adding ? (
          <input
            autoFocus className="input !w-36 !py-1 text-xs" value={draft} placeholder="Nuevo…"
            onChange={(e) => setDraft(e.target.value)} onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { e.preventDefault(); commit() }
              if (e.key === 'Escape') { e.stopPropagation(); setDraft(''); setAdding(false) }
            }}
          />
        ) : (
          <button type="button" onClick={() => setAdding(true)} className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-dashed border-line px-2.5 py-1 text-xs text-muted hover:text-ink">
            <Plus size={12} /> Añadir
          </button>
        )}
        <button
          type="button" onClick={() => setEditing((v) => !v)} aria-label={editing ? 'Terminar edición' : 'Editar lista'}
          className="ml-auto cursor-pointer rounded-md p-1 text-muted hover:bg-bg hover:text-ink"
        >
          {editing ? <Check size={13} /> : <Pencil size={13} />}
        </button>
      </div>
    </div>
  )
}
