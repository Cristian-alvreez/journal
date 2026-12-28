import { Copy, Image, Maximize, X } from 'lucide-react'
import { useState } from 'react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { money0, pnlColor, signedMoney } from '../../lib/format'
import { useStore } from '../../store'
import type { Trade } from '../../types'
import { ConfirmDialog } from '../Modal'
import { ImageGallery } from './ImageGallery'

interface TradeDetailProps {
  trade: Trade
  onClose: () => void
}

export function TradeDetail({ trade, onClose }: TradeDetailProps) {
  const { deleteTrade, accounts } = useStore()
  const [deleting, setDeleting] = useState(false)
  const [galleryOpen, setGalleryOpen] = useState(false)
  const [galleryIndex, setGalleryIndex] = useState(0)

  const accName = accounts.find((a) => a.id === trade.accountId)?.name ?? '—'
  const closed = new Date(trade.closedAt)
  const hasData = Boolean(
    trade.entryPrice || trade.exitPrice || trade.stopLoss || trade.target ||
    trade.size || trade.mae || trade.mfe || trade.playbook?.length ||
    trade.liquidityTargets?.length || trade.notes || trade.images?.length
  )

  function copyText(text: string) {
    navigator.clipboard.writeText(text)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-2 sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Detalle de la operación" className="flex h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-line bg-card shadow-2xl">
        {/* Barra superior */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-card px-6 py-4">
          <div>
            <h2 className="text-lg font-bold tracking-tight">Detalle de la operación</h2>
            <p className="text-sm text-muted mt-1">
              {trade.symbol} · {format(closed, "dd 'de' MMMM yyyy", { locale: es })} ·
              {trade.session || 'Sin sesión'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {trade.images?.length && (
              <button className="btn" onClick={() => { setGalleryIndex(0); setGalleryOpen(true) }} title="Ver galería de imágenes">
                <Image size={14} /> Galería ({trade.images.length})
              </button>
            )}
            <button className="btn" onClick={() => copyText(JSON.stringify(trade, null, 2))} title="Copiar JSON">
              <Copy size={14} />
            </button>
            <button className="btn btn-danger" onClick={() => setDeleting(true)} title="Eliminar operación">
              <X size={14} />
            </button>
            <button className="rounded-md p-1.5 text-muted hover:bg-bg" aria-label="Cerrar" onClick={onClose}>
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Cuerpo con scroll */}
        <div className="flex-1 overflow-y-auto p-6 lg:p-8">
          {/* Resumen principal */}
          <div className="grid gap-4 md:grid-cols-12">
            <div className="md:col-span-4 card p-4">
              <span className="eyebrow block mb-2">Resultado</span>
              <div className={`num text-4xl font-bold tracking-tight ${pnlColor(trade.pnl)}`}>
                {signedMoney(trade.pnl)}
              </div>
              {trade.riskDollars > 0 && (
                <div className="mt-2 text-xs text-muted">
                  R:R realizado {trade.realizedRR?.toFixed(2) ?? '—'} · Riesgo {money0(trade.riskDollars)}
                </div>
              )}
            </div>
            <div className="md:col-span-4 card p-4">
              <span className="eyebrow block mb-2">Cuenta</span>
              <div className="text-lg font-semibold">{accName}</div>
              <div className="mt-1 text-xs text-muted">{trade.accountId.slice(0, 8)}…</div>
            </div>
            <div className="md:col-span-4 card p-4">
              <span className="eyebrow block mb-2">Setup / Sesión</span>
              <div className="text-lg font-semibold">{trade.setup || '—'}</div>
              <div className="mt-1 text-xs text-muted">{trade.session || 'Sin sesión'}</div>
            </div>
          </div>

          {/* Ejecución */}
          {hasData && (
            <section className="mt-6 card p-6">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-sm font-semibold">Ejecución</h3>
                <span className="text-xs text-muted">Entrada, salida, niveles y tamaño</span>
              </div>
              <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
                <div className="flex flex-col">
                  <span className="label">Entrada</span>
                  <span className="num font-medium">{trade.entryPrice !== undefined ? String(trade.entryPrice) : '—'}</span>
                </div>
                <div className="flex flex-col">
                  <span className="label">Salida</span>
                  <span className="num font-medium">{trade.exitPrice !== undefined ? String(trade.exitPrice) : '—'}</span>
                </div>
                <div className="flex flex-col">
                  <span className="label">Stop Loss</span>
                  <span className="num font-medium">{trade.stopLoss !== undefined ? String(trade.stopLoss) : '—'}</span>
                </div>
                <div className="flex flex-col">
                  <span className="label">Objetivo</span>
                  <span className="num font-medium">{trade.target !== undefined ? String(trade.target) : '—'}</span>
                </div>
                <div className="flex flex-col">
                  <span className="label">Tamaño</span>
                  <span className="num font-medium">{trade.size !== undefined ? String(trade.size) : '—'}</span>
                </div>
                <div className="flex flex-col">
                  <span className="label">Dirección</span>
                  <span className={`font-medium ${trade.direction === 'long' ? 'text-pos' : 'text-neg'}`}>
                    {trade.direction === 'long' ? 'Long' : trade.direction === 'short' ? 'Short' : '—'}
                  </span>
                </div>
                {trade.plannedRR !== undefined && (
                  <div className="flex flex-col">
                    <span className="label">R:R previsto</span>
                    <span className="num font-medium">{trade.plannedRR.toFixed(2)}R</span>
                  </div>
                )}
                {trade.realizedRR !== undefined && (
                  <div className="flex flex-col">
                    <span className="label">R:R realizado</span>
                    <span className="num font-medium">{trade.realizedRR.toFixed(2)}R</span>
                  </div>
                )}
                {trade.entryTime && (
                  <div className="flex flex-col">
                    <span className="label">Hora entrada (NY)</span>
                    <span className="num font-medium">{trade.entryTime}</span>
                  </div>
                )}
                {trade.exitTime && (
                  <div className="flex flex-col">
                    <span className="label">Hora salida (NY)</span>
                    <span className="num font-medium">{trade.exitTime}</span>
                  </div>
                )}
                {trade.mae !== undefined && (
                  <div className="flex flex-col">
                    <span className="label">MAE ($)</span>
                    <span className={`num font-medium ${trade.mae < 0 ? 'text-neg' : 'text-ink'}`}>{signedMoney(trade.mae)}</span>
                  </div>
                )}
                {trade.mfe !== undefined && (
                  <div className="flex flex-col">
                    <span className="label">MFE ($)</span>
                    <span className={`num font-medium ${trade.mfe > 0 ? 'text-pos' : 'text-ink'}`}>{signedMoney(trade.mfe)}</span>
                  </div>
                )}
              </div>
              {(trade.partials?.length || trade.adds?.length) && (
                <div className="mt-4 border-t border-line pt-4">
                  <h4 className="text-xs font-semibold mb-2">Partiales y añadidos</h4>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {trade.partials?.map((f, i) => (
                      <div key={i} className="card p-3">
                        <span className="eyebrow block text-[10px] mb-1">Parcial #{i + 1}</span>
                        <div className="flex justify-between text-sm">
                          <span className="text-muted">Precio</span><span className="num">{f.price}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-muted">Tamaño</span><span className="num">{f.size}</span>
                        </div>
                      </div>
                    ))}
                    {trade.adds?.map((f, i) => (
                      <div key={i} className="card p-3">
                        <span className="eyebrow block text-[10px] mb-1">Añadido #{i + 1}</span>
                        <div className="flex justify-between text-sm">
                          <span className="text-muted">Precio</span><span className="num">{f.price}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-muted">Tamaño</span><span className="num">{f.size}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* CRT */}
          {(trade.playbook?.length || trade.liquidityTargets?.length || trade.crtConfluences?.length || trade.crtConfirmations?.length || trade.crtContext?.length) && (
            <section className="mt-6 card p-6">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-sm font-semibold">Candle Range Theory</h3>
                <span className="text-xs text-muted">Playbook, liquidez y contexto</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                {trade.playbook?.length && (
                  <div className="card p-4">
                    <span className="eyebrow block text-[10px] mb-2">Playbook</span>
                    <div className="flex flex-wrap gap-1.5">
                      {trade.playbook.map((p) => (
                        <span key={p} className="pill bg-ink/5 text-ink border border-line text-xs">{p}</span>
                      ))}
                    </div>
                  </div>
                )}
                {trade.liquidityTargets?.length && (
                  <div className="card p-4">
                    <span className="eyebrow block text-[10px] mb-2">Liquidez</span>
                    <div className="flex flex-wrap gap-1.5">
                      {trade.liquidityTargets.map((l) => (
                        <span key={l} className="pill bg-ink/5 text-ink border border-line text-xs">{l}</span>
                      ))}
                    </div>
                  </div>
                )}
                {trade.crtConfluences?.length && (
                  <div className="card p-4">
                    <span className="eyebrow block text-[10px] mb-2">Confluencias</span>
                    <div className="flex flex-wrap gap-1.5">
                      {trade.crtConfluences.map((c) => (
                        <span key={c} className="pill bg-ink/5 text-ink border border-line text-xs">{c}</span>
                      ))}
                    </div>
                  </div>
                )}
                {trade.crtConfirmations?.length && (
                  <div className="card p-4">
                    <span className="eyebrow block text-[10px] mb-2">Confirmaciones</span>
                    <div className="flex flex-wrap gap-1.5">
                      {trade.crtConfirmations.map((c) => (
                        <span key={c} className="pill bg-ink/5 text-ink border border-line text-xs">{c}</span>
                      ))}
                    </div>
                  </div>
                )}
                {trade.crtContext?.length && (
                  <div className="card p-4">
                    <span className="eyebrow block text-[10px] mb-2">Contexto</span>
                    <div className="flex flex-wrap gap-1.5">
                      {trade.crtContext.map((c) => (
                        <span key={c} className="pill bg-ink/5 text-ink border border-line text-xs">{c}</span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Psicología */}
          {(trade.emotions?.length || trade.revenge || trade.grade || trade.followedPlan !== undefined) && (
            <section className="mt-6 card p-6">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-sm font-semibold">Psicología y ejecución</h3>
                <span className="text-xs text-muted">Estado mental y seguimiento del plan</span>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                {trade.followedPlan !== undefined && (
                  <div className="card p-4">
                    <span className="eyebrow block text-[10px] mb-2">¿Seguí el plan?</span>
                    <div className={`pill ${trade.followedPlan ? 'bg-pos-soft text-pos border border-pos/30' : 'bg-neg-soft text-neg border border-neg/30'}`}>

{trade.followedPlan ? 'Sí' : 'No'}
                    </div>
                  </div>
                )}
                {trade.revenge && trade.revenge !== 'none' && (
                  <div className="card p-4">
                    <span className="eyebrow block text-[10px] mb-2">Venganza</span>
                    <div className={`pill ${trade.revenge === 'revenge' ? 'bg-neg-soft text-neg' : trade.revenge === 'possible' ? 'bg-neg/10 text-neg' : 'bg-pos-soft text-pos'}`}>
                      {trade.revenge === 'revenge' ? 'Venganza' : trade.revenge === 'possible' ? 'Posible' : 'No'}
                    </div>
                  </div>
                )}
                {trade.grade && (
                  <div className="card p-4">
                    <span className="eyebrow block text-[10px] mb-2">Calificación</span>
                    <div className={`num text-2xl font-bold ${trade.grade === 'A+' || trade.grade === 'A' ? 'text-pos' : trade.grade === 'F' ? 'text-neg' : 'text-ink'}`}>
                      {trade.grade}
                    </div>
                  </div>
                )}
                {trade.emotions?.length && (
                  <div className="sm:col-span-3 card p-4">
                    <span className="eyebrow block text-[10px] mb-2">Emociones</span>
                    <div className="flex flex-wrap gap-1.5">
                      {trade.emotions.map((e) => (
                        <span key={e} className={`pill text-xs ${e === 'FOMO' || e === 'Miedo' || e === 'Ansioso' || e === 'Impaciente' || e === 'Avaricioso' || e === 'Frustrado' || e === 'Dudoso' ? 'bg-neg-soft text-neg border border-neg/30' : 'bg-pos-soft text-pos border border-pos/30'}`}>
                          {e}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Notas y motivo de salida */}
          {(trade.exitReason || trade.notes) && (
            <section className="mt-6 card p-6">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-sm font-semibold">Notas y motivo de salida</h3>
              </div>
              {trade.exitReason && (
                <div className="mb-3">
                  <span className="eyebrow block text-[10px] mb-1">Motivo de salida</span>
                  <div className="pill bg-ink/5 text-ink border border-line text-sm">{trade.exitReason}</div>
                </div>
              )}
              {trade.notes && (
                <div>
                  <span className="eyebrow block text-[10px] mb-1">Notas</span>
                  <div className="whitespace-pre-wrap text-sm text-ink/90 bg-bg rounded-xl p-3 border border-line">{trade.notes}</div>
                </div>
              )}
            </section>
          )}

          {/* Imágenes */}
          {trade.images?.length && (
            <section className="mt-6 card p-6">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-sm font-semibold">Capturas ({trade.images.length})</h3>
                <button className="btn btn-primary !text-xs !px-3" onClick={() => { setGalleryIndex(0); setGalleryOpen(true) }}>
                  <Maximize size={13} className="mr-1" /> Ver a pantalla completa
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {trade.images.map((src, i) => (
                  <div key={i} className="group relative overflow-hidden rounded-xl border border-line bg-bg">
                    <img src={src} alt={`Captura ${i + 1}`} className="aspect-square w-full object-cover transition-transform group-hover:scale-105" loading="lazy" />
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setGalleryIndex(i); setGalleryOpen(true) }}
                      className="absolute right-2 top-2 cursor-pointer rounded-md bg-white/90 p-1 text-neg shadow-sm hover:bg-white"
                    >
                      <Maximize size={12} />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {deleting && (
          <ConfirmDialog
            title="Eliminar operación"
            message={`Se eliminará la operación ${trade.symbol} de ${signedMoney(trade.pnl)}. Esta acción no se puede deshacer.`}
            onConfirm={() => { deleteTrade(trade.id); onClose() }}
            onClose={() => setDeleting(false)}
          />
        )}
        {galleryOpen && trade.images && (
          <ImageGallery images={trade.images} index={galleryIndex} onClose={() => setGalleryOpen(false)} />
        )}
      </div>
    </div>
  )
}


