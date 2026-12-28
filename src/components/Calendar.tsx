import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { startOfMonth, endOfMonth, startOfWeek, endOfWeek, eachDayOfInterval, format, subMonths, addMonths, isSameMonth, isToday } from 'date-fns'
import { es } from 'date-fns/locale'
import { pnlColor, signedMoney0 } from '../lib/format'
import { useScope } from '../lib/useScope'

export function Calendar() {
  const { scopeTrades } = useScope()
  const [viewDate, setViewDate] = useState(new Date())

  const prevMonth = () => setViewDate(subMonths(viewDate, 1))
  const nextMonth = () => setViewDate(addMonths(viewDate, 1))

  const monthStart = startOfMonth(viewDate)
  const monthEnd = endOfMonth(viewDate)
  const weekStart = startOfWeek(monthStart, { weekStartsOn: 1 })
  const weekEnd = endOfWeek(monthEnd, { weekStartsOn: 1 })
  const days = eachDayOfInterval({ start: weekStart, end: weekEnd })

  // PnL por día
  const pnlByDay = new Map<string, number>()
  const countByDay = new Map<string, number>()
  for (const t of scopeTrades) {
    const d = new Date(t.closedAt)
    const key = format(d, 'yyyy-MM-dd')
    pnlByDay.set(key, (pnlByDay.get(key) ?? 0) + t.pnl)
    countByDay.set(key, (countByDay.get(key) ?? 0) + 1)
  }

  const monthLabel = format(viewDate, 'MMMM yyyy', { locale: es })
  const rowCount = Math.ceil(days.length / 7)

  return (
    <section className="bento p-4">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold tracking-tight">Calendario de trading</h2>
          <p className="text-sm text-muted">Haz clic en un día para ver las operaciones</p>
        </div>
        <div className="flex items-center gap-3">
          <button className="btn" onClick={prevMonth} title="Mes anterior">
            <ChevronLeft size={14} />
          </button>
          <span className="text-sm font-semibold">{monthLabel}</span>
          <button className="btn" onClick={nextMonth} title="Mes siguiente">
            <ChevronRight size={14} />
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-min text-sm border-collapse">
          <thead>
            <tr className="text-xs text-muted border-b border-line">
                            {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => (
                <th key={d} className="w-12 h-12 text-center font-medium">{d}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: rowCount }).map((_, rowIdx) => {
              const weekDays = days.slice(rowIdx * 7, (rowIdx + 1) * 7)
              return (
                <tr key={rowIdx} className="border-b border-line/50">
                  {weekDays.map((day) => {
                    const currentMonth = isSameMonth(day, viewDate)
                    const key = format(day, 'yyyy-MM-dd')
                    const dayPnl = pnlByDay.get(key) ?? 0
                    const dayCount = countByDay.get(key) ?? 0
                    const hasTrades = dayCount > 0

                    return (
                      <td
                        key={key}
                        className={`w-12 h-12 text-center rounded-lg transition-colors cursor-pointer ${
                          !currentMonth ? 'text-muted/40' : ''
                        } ${isToday(day) ? 'ring-1 ring-ink' : ''} ${hasTrades
                          ? pnlColor(dayPnl) === 'text-pos'
                            ? 'bg-pos/10 border border-pos/30'
                            : pnlColor(dayPnl) === 'text-neg'
                              ? 'bg-neg/10 border border-neg/30'
                              : 'bg-bg/50 border border-line/50'
                          : 'bg-white border border-line/50'
                        }`}
                      >
                        <div className="text-xs font-medium leading-none">
                          {format(day, 'd')}
                        </div>
                        {hasTrades && (
                          <div className="mt-0.5">
                            <span className={`num text-[10px] font-semibold block ${pnlColor(dayPnl)}`}>
                              {signedMoney0(dayPnl)}
                            </span>
                            <span className="text-[9px] text-muted/60 block">{dayCount}</span>
                          </div>
                        )}
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex flex-wrap gap-2 text-xs text-muted">
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-pos/20 border border-pos/30" /> Ganador</span>
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-neg/20 border border-neg/30" /> Perdedor</span>
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-line" /> Sin operaciones</span>
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-muted/30" /> Otro mes</span>
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full ring-1 ring-ink" /> Hoy</span>
      </div>
    </section>
  )
}
