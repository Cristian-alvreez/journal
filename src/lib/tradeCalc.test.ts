import { describe, expect, it } from 'vitest'
import { buildClosedAt, calcTrade, sessionFromTime, type CalcInput } from './tradeCalc'

const base: CalcInput = {
  direction: 'long', entry: 100, exit: 110, stop: 95, target: 115, size: 2, partials: [], adds: [], pointValue: 2,
}

describe('calcTrade', () => {
  it('long simple (MNQ)', () => {
    expect(calcTrade(base)).toEqual({ pnl: 40, realizedRR: 2, plannedRR: 3, risk: 20 })
  })
  it('short con pérdida', () => {
    const r = calcTrade({ ...base, direction: 'short', entry: 100, stop: 105, exit: 103, target: 90, pointValue: 50, size: 1 })
    expect(r.pnl).toBe(-150)
    expect(r.realizedRR).toBe(-0.6)
    expect(r.plannedRR).toBe(2)
  })
  it('parcial: el resto se cierra a la salida', () => {
    const r = calcTrade({ ...base, partials: [{ price: 105, size: 1 }] })
    expect(r.pnl).toBe(30)
    expect(r.realizedRR).toBe(1.5)
  })
  it('añadido: usa entrada media y suma riesgo', () => {
    const r = calcTrade({ ...base, size: 1, adds: [{ price: 98, size: 1 }] })
    expect(r.pnl).toBe(44)
    expect(r.realizedRR).toBe(2.2)
    expect(r.risk).toBe(20)
  })
  it('sin valor por punto no inventa el P&L pero sí el R:R', () => {
    const r = calcTrade({ ...base, pointValue: null })
    expect(r.pnl).toBeNull()
    expect(r.realizedRR).toBe(2)
  })
  it('sin tamaño: solo R:R simple', () => {
    expect(calcTrade({ ...base, size: undefined })).toMatchObject({ pnl: null, realizedRR: 2 })
  })
  it('parciales mayores que la posición → sin cálculo', () => {
    expect(calcTrade({ ...base, partials: [{ price: 105, size: 3 }] }).pnl).toBeNull()
  })
  it('falta la salida → sin P&L', () => {
    expect(calcTrade({ ...base, exit: undefined }).pnl).toBeNull()
  })
})

describe('sessionFromTime', () => {
  it.each([
    ['20:00', 'Asia'], ['01:59', 'Asia'], ['03:00', 'London'], ['08:29', 'London'],
    ['09:30', 'NY AM'], ['12:00', 'NY PM'], ['15:59', 'NY PM'], ['17:00', 'Sin sesión'],
  ])('%s → %s', (t, s) => expect(sessionFromTime(t)).toBe(s))
  it('hora inválida', () => expect(sessionFromTime('abc')).toBeNull())
})

describe('buildClosedAt', () => {
  it('usa salida, luego entrada, luego mediodía', () => {
    expect(new Date(buildClosedAt('2026-12-10', '10:15', '09:30')!).getHours()).toBe(10)
    expect(new Date(buildClosedAt('2026-12-10', undefined, '09:30')!).getHours()).toBe(9)
    expect(new Date(buildClosedAt('2026-12-10')!).getHours()).toBe(12)
  })
  it('fecha inválida', () => expect(buildClosedAt('nope')).toBeNull())
})
