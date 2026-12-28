import { ImagePlus, Link2, Trash2, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { fileToDataUrl, isValidImageUrl, kb, MAX_IMAGES } from '../../lib/images'
import { Card } from './ui'

export function ImagePanel({ images, onChange }: { images: string[]; onChange: (next: string[]) => void }) {
  const [tab, setTab] = useState<'upload' | 'link'>('upload')
  const [link, setLink] = useState('')
  const [msg, setMsg] = useState('')
  const [drag, setDrag] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  // Refs para que el listener de pegado (registrado una vez) vea siempre el estado actual.
  const imagesRef = useRef(images)
  const onChangeRef = useRef(onChange)
  useEffect(() => { imagesRef.current = images; onChangeRef.current = onChange })

  async function addFiles(files: File[]) {
    setMsg('')
    const room = MAX_IMAGES - imagesRef.current.length
    if (room <= 0) return setMsg(`Máximo ${MAX_IMAGES} imágenes por operación.`)
    const next: string[] = []
    for (const f of files.filter((x) => x.type.startsWith('image/')).slice(0, room)) {
      try { next.push(await fileToDataUrl(f)) } catch { setMsg('No se pudo procesar una de las imágenes.') }
    }
    if (next.length) onChangeRef.current([...imagesRef.current, ...next])
  }

  // Cmd/Ctrl+V: pega capturas desde el portapapeles.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const files = [...(e.clipboardData?.files ?? [])].filter((f) => f.type.startsWith('image/'))
      if (files.length === 0) return
      e.preventDefault()
      void addFiles(files)
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [])

  function addLink() {
    if (!isValidImageUrl(link)) return setMsg('Pega una URL http(s) válida.')
    if (images.length >= MAX_IMAGES) return setMsg(`Máximo ${MAX_IMAGES} imágenes por operación.`)
    onChange([...images, link.trim()]); setLink(''); setMsg('')
  }

  const tabCls = (on: boolean) =>
    `flex-1 cursor-pointer rounded-md px-3 py-1 text-sm font-medium ${on ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink'}`

  return (
    <Card title="IMÁGENES" aside={<span className="num label">{images.length}/{MAX_IMAGES} · {kb(images.filter((i) => i.startsWith('data:')))} KB</span>}>
      <div className="mb-3 flex rounded-lg border border-line bg-bg p-0.5" role="tablist">
        <button role="tab" aria-selected={tab === 'upload'} className={tabCls(tab === 'upload')} onClick={() => setTab('upload')}>
          <Upload size={13} className="mr-1 inline" />Subir
        </button>
        <button role="tab" aria-selected={tab === 'link'} className={tabCls(tab === 'link')} onClick={() => setTab('link')}>
          <Link2 size={13} className="mr-1 inline" />Pegar un enlace
        </button>
      </div>

      {tab === 'upload' ? (
        <div
          onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); void addFiles([...e.dataTransfer.files]) }}
          className={`flex flex-col items-center gap-2 rounded-xl border border-dashed px-4 py-8 text-center ${drag ? 'border-accent bg-accent/5' : 'border-line bg-bg/50'}`}
        >
          <ImagePlus size={22} className="text-muted" />
          <p className="text-sm">Suelta capturas aquí o pégalas con <kbd className="rounded border border-line bg-white px-1 text-xs">⌘ V</kbd></p>
          <button type="button" className="btn" onClick={() => fileRef.current?.click()}>Elegir archivos</button>
          <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { void addFiles([...(e.target.files ?? [])]); e.target.value = '' }} />
        </div>
      ) : (
        <div className="flex gap-2">
          <input className="input" placeholder="https://…/captura.png" value={link} onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addLink() } }} />
          <button type="button" className="btn btn-primary" onClick={addLink}>Añadir</button>
        </div>
      )}
      {msg && <p className="mt-2 text-xs text-neg">{msg}</p>}

      {images.length > 0 && (
        <ul className="mt-3 grid grid-cols-2 gap-2">
          {images.map((src, i) => (
            <li key={i} className="group relative overflow-hidden rounded-lg border border-line bg-bg">
              <img src={src} alt={`Captura ${i + 1}`} className="aspect-video w-full object-cover" loading="lazy" />
              <button
                type="button" aria-label={`Eliminar imagen ${i + 1}`}
                onClick={() => onChange(images.filter((_, j) => j !== i))}
                className="absolute right-1 top-1 cursor-pointer rounded-md bg-white/90 p-1 text-neg opacity-0 shadow-sm focus:opacity-100 group-hover:opacity-100"
              >
                <Trash2 size={13} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
