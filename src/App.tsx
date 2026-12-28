import { AccountsSidebar } from './components/AccountsSidebar'
import { AdvancedAnalytics } from './components/AdvancedAnalytics'
import { Calendar } from './components/Calendar'
import { Diary } from './components/Diary'
import { TrackRecord } from './components/TrackRecord'
import { HeaderPnL } from './components/HeaderPnL'
import { PnLChart } from './components/PnLChart'
import { RightPanel } from './components/RightPanel'
import { StatCards } from './components/StatCards'
import { Strategy } from './components/Strategy'
import { TopBar } from './components/TopBar'
import { WeeklySummary } from './components/WeeklySummary'
import { useUI } from './lib/ui'
import { useStore } from './store'

const TITLES = { diario: 'Diario', estrategia: 'Estrategia', analisis: 'Análisis' } as const

export default function App() {
  const tab = useStore((s) => s.tab)
  const hideMoney = useUI((s) => s.hideMoney)

  return (
    <div className="min-h-screen" data-hide-money={hideMoney}>
      <TopBar />
      <main className="mx-auto grid max-w-[1600px] gap-4 p-4 lg:grid-cols-[250px_minmax(0,1fr)] xl:grid-cols-[250px_minmax(0,1fr)_330px]">
        <AccountsSidebar />
        {tab === 'panel' ? (
          <>
            <div className="min-w-0 space-y-6">
              <HeaderPnL />
              <StatCards />
              <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <PnLChart />
                <WeeklySummary />
              </div>
              <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                <Calendar />
                <AdvancedAnalytics />
              </div>
              <TrackRecord />
            </div>
            <div className="lg:col-span-2 xl:col-span-1"><RightPanel /></div>
          </>
        ) : tab === 'diario' ? (
          <Diary />
        ) : tab === 'estrategia' ? (
          <Strategy />
        ) : tab === 'analisis' ? (
          <AdvancedAnalytics />
        ) : (
          <div className="bento flex min-h-64 items-center justify-center text-sm text-muted xl:col-span-2">
            {TITLES[tab]} — próximamente.
          </div>
        )}
      </main>
    </div>
  )
}
