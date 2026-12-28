// Cifras estilo en-US ($1,595.00, decimales con punto), siempre tabulares (clase .num).
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 })
const usd0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })

export const money = (n: number) => usd.format(n)
export const money0 = (n: number) => usd0.format(n)

const signed = (n: number, f: Intl.NumberFormat) => {
  const s = f.format(Math.abs(n))
  return n > 0 ? `+${s}` : n < 0 ? `-${s}` : s
}
/** +$120.00 / -$45.00 */
export const signedMoney = (n: number) => signed(n, usd)
/** +$1,595 */
export const signedMoney0 = (n: number) => signed(Math.round(n), usd0)

export function signedPct(n: number): string {
  const s = `${Math.abs(n).toFixed(1)}%`
  return n > 0 ? `+${s}` : n < 0 ? `-${s}` : s
}

export const pct = (n: number, d = 0) => `${n.toFixed(d)}%`
export const ratio = (n: number | null) => (n === null ? '∞' : n.toFixed(2))

export const pnlColor = (n: number) => (n > 0 ? 'text-pos' : n < 0 ? 'text-neg' : 'text-muted')
