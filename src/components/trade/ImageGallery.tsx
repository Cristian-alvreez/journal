import { ChevronLeft, ChevronRight, Download, X, ZoomIn, ZoomOut } from 'lucide-react'
import { useEffect, useState } from 'react'

interface ImageGalleryProps {
  images: string[]
  index: number
  onClose: () => void
}

export function ImageGallery({ images, index, onClose }: ImageGalleryProps) {
  const [current, setCurrent] = useState(index)
  const [zoomLevel, setZoomLevel] = useState(1)
  const [zoomPos, setZoomPos] = useState({ x: 0, y: 0 })

  useEffect(() => {
    setCurrent(index)
    setZoomLevel(1)
    setZoomPos({ x: 0, y: 0 })
  }, [index])

  const src = images[current]

  function downloadImage() {
    const a = document.createElement('a')
    a.href = src
    a.download = `captura-${current + 1}.jpg`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  }

  return (
    <div className="fixed inset-0 z-[60] bg-black flex items-center justify-center p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="absolute inset-0 bg-black/80" onClick={onClose} />

      <div className="relative z-10 max-w-[90vw] max-h-[90vh] flex flex-col items-center">
        <div className="absolute top-4 left-0 right-0 flex justify-between items-start px-4 z-20">
          <div className="flex items-center gap-2 text-white">
            <span className="bg-black/60 backdrop-blur px-3 py-1 rounded-lg text-sm font-medium">
              {current + 1} / {images.length}
            </span>
          </div>
          <div className="flex gap-2">
            <button onClick={downloadImage} className="bg-black/60 backdrop-blur p-2 rounded-lg hover:bg-black/80 text-white transition-colors" title="Descargar">
              <Download size={16} strokeWidth={2} />
            </button>
            <button onClick={() => setZoomLevel((z) => Math.min(z + 0.5, 4))} className="bg-black/60 backdrop-blur p-2 rounded-lg hover:bg-black/80 text-white transition-colors" title="Ampliar zoom">
              <ZoomIn size={16} strokeWidth={2} />
            </button>
            <button onClick={() => setZoomLevel((z) => Math.max(z - 0.5, 1))} className="bg-black/60 backdrop-blur p-2 rounded-lg hover:bg-black/80 text-white transition-colors" title="Reducir zoom">
              <ZoomOut size={16} strokeWidth={2} />
            </button>
            <button onClick={onClose} className="bg-black/60 backdrop-blur p-2 rounded-lg hover:bg-black/80 text-white transition-colors" title="Cerrar">
              <X size={20} strokeWidth={2} />
            </button>
          </div>
        </div>

        <div
          className="relative inline-block cursor-move"
          onWheel={(e) => {
            e.preventDefault()
            const delta = e.deltaY > 0 ? -0.5 : 0.5
            setZoomLevel((z) => Math.min(Math.max(z + delta, 1), 4))
          }}
          onMouseMove={(e) => {
            if (zoomLevel === 1) return
            const rect = e.currentTarget.getBoundingClientRect()
            const x = ((e.clientX - rect.left) / rect.width - 0.5) * 2
            const y = ((e.clientY - rect.top) / rect.height - 0.5) * 2
            setZoomPos({ x, y })
          }}
          style={{
            transform: `scale(${zoomLevel}) translate(${zoomPos.x * 100}px, ${zoomPos.y * 100}px)`,
            transformOrigin: 'center center',
          }}
        >
          <img
            src={src}
            alt={`Captura ${current + 1}`}
            className="max-w-[80vw] max-h-[75vh] rounded-xl shadow-2xl border border-white/10 bg-black"
            loading="lazy"
            draggable={false}
          />
        </div>

        {images.length > 1 && (
          <div className="absolute inset-y-0 flex justify-between items-center pointer-events-none px-6">
            <button
              disabled={current === 0}
              onClick={() => setCurrent((c) => Math.max(c - 1, 0))}
              className="pointer-events-auto hidden md:flex p-4 text-white/60 hover:text-white transition-colors"
              title="Anterior"
            >
              <ChevronLeft size={24} strokeWidth={2} />
            </button>
            <button
              disabled={current === images.length - 1}
              onClick={() => setCurrent((c) => Math.min(c + 1, images.length - 1))}
              className="pointer-events-auto hidden md:flex p-4 text-white/60 hover:text-white transition-colors"
              title="Siguiente"
            >
              <ChevronRight size={24} strokeWidth={2} />
            </button>
          </div>
        )}
      </div>

      <div className="absolute bottom-4 left-0 right-0 flex justify-center">
        <span className="bg-black/60 backdrop-blur px-3 py-1 rounded-lg text-xs text-white/70">
          ← → para navegar · Esc para cerrar
        </span>
      </div>
    </div>
  )
}
