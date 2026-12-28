import { addDays, setHours, setMinutes, startOfDay } from 'date-fns'
import type { Account, Trade } from '../types'
import { DEFAULT_TAGS } from './crt'

// PRNG determinista para que los datos de ejemplo sean estables.
function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const SETUPS = DEFAULT_TAGS.playbook
const SESSIONS = ['NY AM', 'NY PM', 'London', 'Asia']

const ACCOUNTS: Account[] = [
  { id: 'acc-live-funded', name: 'Apex 50K Fondeada', initialBalance: 50000, mode: 'live', status: 'funded' },
  { id: 'acc-live-micro', name: 'Cuenta real MNQ', initialBalance: 5000, mode: 'live', status: 'active' },
  { id: 'acc-sim-150', name: 'Topstep 150K', initialBalance: 150000, mode: 'sim', status: 'active' },
  { id: 'acc-sim-pass', name: 'Eval 50K #1', initialBalance: 50000, mode: 'sim', status: 'passed' },
  { id: 'acc-sim-fail', name: 'Eval 50K #2', initialBalance: 50000, mode: 'sim', status: 'failed' },
]

interface Profile { symbol: 'MNQ' | 'ES'; risk: [number, number]; winrate: number; days: number }
const PROFILES: Record<string, Profile> = {
  'acc-live-funded': { symbol: 'MNQ', risk: [150, 300], winrate: 0.6, days: 40 },
  'acc-live-micro': { symbol: 'MNQ', risk: [25, 60], winrate: 0.55, days: 40 },
  'acc-sim-150': { symbol: 'ES', risk: [200, 450], winrate: 0.58, days: 40 },
  'acc-sim-pass': { symbol: 'MNQ', risk: [100, 220], winrate: 0.62, days: 40 },
  'acc-sim-fail': { symbol: 'ES', risk: [150, 400], winrate: 0.4, days: 40 },
}

export function buildSeed(now = new Date()): { accounts: Account[]; trades: Trade[] } {
  const rand = mulberry32(20261217)
  const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)]
  const trades: Trade[] = []
  let n = 0

  for (const acc of ACCOUNTS) {
    const p = PROFILES[acc.id]
    for (let d = p.days; d >= 0; d--) {
      const day = addDays(startOfDay(now), -d)
      const dow = day.getDay()
      if (dow === 0 || dow === 6) continue
      if (rand() < 0.35) continue // días sin operar
      const perDay = 1 + Math.floor(rand() * 3)
      for (let i = 0; i < perDay; i++) {
        const risk = Math.round(p.risk[0] + rand() * (p.risk[1] - p.risk[0]))
        const win = rand() < p.winrate
        const pnl = win
          ? Math.round(risk * (0.8 + rand() * 2.2))
          : -Math.round(risk * (0.6 + rand() * 0.5))
        const closedAt = setMinutes(setHours(day, 9 + Math.floor(rand() * 7)), Math.floor(rand() * 60))
        if (closedAt > now) continue
        trades.push({
          id: `seed-${n++}`,
          accountId: acc.id,
          symbol: p.symbol,
          setup: pick(SETUPS),
          session: rand() < 0.8 ? 'NY AM' : pick(SESSIONS),
          pnl,
          riskDollars: risk,
          closedAt: closedAt.toISOString(),
        })
      }
    }
  }
  return { accounts: ACCOUNTS, trades }
}
