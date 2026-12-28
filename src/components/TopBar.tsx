import { BarChart3, BookOpen, Download, LayoutGrid, Target, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { useStore } from '../store'
import type { Tab } from '../types'
import { ConfirmDialog, Modal } from './Modal'

const TABS: { id: Tab; label: string; icon: typeof LayoutGrid }[] = [
  { id: 'panel', label: 'Panel', icon: LayoutGrid },
  { id: 'diario', label: 'Diario', icon: BookOpen },
  { id: 'estrategia', label: 'Estrategia', icon: Target },
  { id: 'analisis', label: 'Análisis', icon: BarChart3 },
]

export function TopBar() {
  const { mode, tab, setTab, exportData, importData } = useStore()
  const fileRef = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<unknown>(null)
  const [importError, setImportError] = useState('')

  function doExport() {
    const blob = new Blob([JSON.stringify(exportData(), null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `journal-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  async function onFile(file?: File) {
    if (!file) return
    try {
      setPending(JSON.parse(await file.text()))
    } catch {
      setImportError('No se pudo leer el archivo: no es un JSON válido.')
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  function confirmImport() {
    try {
      importData(pending)
    } catch (e) {
      setImportError(e instanceof Error ? e.message : 'Archivo no válido.')
    }
  }

  return (
    <header className="border-b border-line bg-white/80 backdrop-blur">
      <div className="mx-auto grid max-w-[1600px] grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 py-2">
        <nav className="flex gap-0.5" aria-label="Secciones">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id} onClick={() => setTab(id)} aria-label={label} aria-current={tab === id ? 'page' : undefined}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium ${
                tab === id ? 'bg-ink text-white' : 'text-muted hover:bg-bg hover:text-ink'
              }`}
            >
              <Icon size={14} strokeWidth={1.75} />
              <span className="hidden md:inline">{label}</span>
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <span className="text-[15px] font-bold tracking-tight">Journal</span>
          <span className="eyebrow rounded-full border border-line bg-white px-2 py-0.5 !text-[10px]">
            {mode === 'live' ? 'Dinero real' : 'Dinero simulado'}
          </span>
        </div>

        <div className="flex justify-end gap-0.5">
          <button className="rounded-lg p-2 text-muted hover:bg-bg hover:text-ink" title="Exportar copia de seguridad (JSON)" aria-label="Exportar datos" onClick={doExport}>
            <Download size={15} strokeWidth={1.75} />
          </button>
          <button className="rounded-lg p-2 text-muted hover:bg-bg hover:text-ink" title="Importar copia de seguridad (JSON)" aria-label="Importar datos" onClick={() => fileRef.current?.click()}>
            <Upload size={15} strokeWidth={1.75} />
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => onFile(e.target.files?.[0])} />
        </div>
      </div>

      {pending !== null && !importError && (
        <ConfirmDialog
          title="Importar datos"
          message="Esto reemplazará todas las cuentas y operaciones actuales por las del archivo. ¿Continuar?"
          confirmLabel="Importar"
          onConfirm={confirmImport}
          onClose={() => setPending(null)}
        />
      )}
      {importError && (
        <Modal title="No se pudo importar" onClose={() => { setImportError(''); setPending(null) }}>
          <p className="text-sm text-neg">{importError}</p>
          <div className="mt-4 flex justify-end">
            <button className="btn" onClick={() => { setImportError(''); setPending(null) }}>Cerrar</button>
          </div>
        </Modal>
      )}
    </header>
  )
}
