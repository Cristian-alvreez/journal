import { describe, expect, it } from 'vitest'
import { parseCsv, parseTradesCsv } from './csv'

describe('parseCsv', () => {
  it('soporta comillas y separador ;', () => {
    expect(parseCsv('a;b\n"x;y";2')).toEqual([['a', 'b'], ['x;y', '2']])
  })
})

describe('parseTradesCsv', () => {
  it('importa filas con pnl explícito o calculado', () => {
    const csv = 'symbol,date,direction,entry,exit,stop,size,pnl\nMNQ,2026-12-10,long,100,110,95,2,\nES,10/12/2026,short,,,,,-120'
    const { trades, errors } = parseTradesCsv(csv, 'a1')
    expect(errors).toEqual([])
    expect(trades.map((t) => t.pnl)).toEqual([40, -120])
    expect(trades[0].riskDollars).toBe(20)
    expect(trades[1].direction).toBe('short')
  })
  it('reporta errores por fila y cabeceras que faltan', () => {
    expect(parseTradesCsv('foo\n1', 'a').errors[0]).toMatch(/obligatorias/)
    const r = parseTradesCsv('symbol,date,pnl\n,2026-12-10,5\nMNQ,xx,5\nMNQ,2026-12-10,', 'a')
    expect(r.trades).toHaveLength(0)
    expect(r.errors).toHaveLength(3)
  })
})

import { filterNewEod, isEodCsv, parseDmy, parseEodCsv, parseImportCsv, parseMoney } from './csv'

describe('parseMoney', () => {
  it.each([
    ['$25.000,00', 25000], ['-$235,50', -235.5], ['$1.234.567,89', 1234567.89], ['$0,00', 0],
    ['($235,50)', -235.5], ['235,5', 235.5], ['$1.000', 1000], ['-$0,50', -0.5],
  ])('%s → %s', (raw, n) => expect(parseMoney(raw)).toBe(n))
  it.each([[''], ['abc'], ['$1,2,3'], ['1.00']])('%j no válido', (raw) => expect(parseMoney(raw)).toBeUndefined())
})

describe('parseDmy', () => {
  it('convierte DD/MM/YYYY', () => expect(parseDmy('05/12/2026')).toBe('2026-12-05'))
  it('acepta un dígito', () => expect(parseDmy('5/2/2026')).toBe('2026-02-05'))
  it('rechaza fechas imposibles o en otro formato', () => {
    expect(parseDmy('31/02/2026')).toBeNull()
    expect(parseDmy('2026-12-05')).toBeNull()
  })
})

const HEADER = 'Día / Fecha,Balance Inicial ($),PnL Neto Día ($),Nº Trades,Balance EOD ($),Máximo EOD Alcanzado ($),Límite Drawdown EOD ($),Distancia al Límite ($),Estado,Notas'
const EOD = [
  HEADER,
  '01/12/2026,"$25.000,00","$320,50",3,"$25.320,50","$25.320,50","$23.000,00","$2.320,50",OK,Buen día',
  '02/12/2026,"$25.320,50","-$235,50",2,"$25.085,00","$25.320,50","$23.000,00","$2.085,00",OK,',
  '03/12/2026,"$25.085,00","$0,00",0,"$25.085,00","$25.320,50","$23.000,00","$2.085,00",OK,Sin operaciones',
  '04/12/2026,"$25.085,00","$0,00",0,"$25.085,00","$25.320,50","$23.000,00","$2.085,00",OK,',
  '05/12/2026,"$25.085,00","$0,00",2,"$25.085,00","$25.320,50","$23.000,00","$2.085,00",OK,Break-even',
  ',,,,"$25.085,00",,,,,',
  '',
].join('\n')

describe('parseEodCsv', () => {
  const r = parseEodCsv(EOD, 'acc')

  it('se detecta por la cabecera', () => {
    expect(isEodCsv([HEADER.split(',')])).toBe(true)
    expect(parseImportCsv(EOD, 'acc').kind).toBe('eod')
    expect(parseImportCsv('symbol,date,pnl\nMNQ,2026-12-10,5', 'acc').kind).toBe('trades')
  })
  it('crea un registro por día con PnL distinto de 0', () => {
    const t = r.trades.filter((x) => x.pnl !== 0)
    expect(t.map((x) => x.pnl)).toEqual([320.5, -235.5])
    expect(t[0]).toMatchObject({ accountId: 'acc', source: 'eod', symbol: 'EOD', notes: 'Buen día' })
    expect(new Date(t[0].closedAt).getDate()).toBe(1)
  })
  it('PnL 0 sin trades → día sin operar (con o sin nota)', () => {
    expect(r.noTradeDays.map((d) => d.date)).toEqual(['2026-12-03', '2026-12-04'])
    expect(r.noTradeDays[0]).toMatchObject({ accountId: 'acc', note: 'Sin operaciones' })
  })
  it('PnL 0 con trades hechos → registro break-even, no día sin operar', () => {
    expect(r.trades.at(-1)).toMatchObject({ pnl: 0, notes: 'Break-even' })
    expect(r.noTradeDays).toHaveLength(2)
  })
  it('ignora la fila final que solo trae el balance y las vacías', () => {
    expect(r.errors).toEqual([])
    expect(r.trades).toHaveLength(3)
  })
  it('PnL 0 con nota "No trades" aunque Nº Trades venga con valor', () => {
    const x = parseEodCsv(`${HEADER}\n06/12/2026,"$1,00","$0,00",1,,,,,OK,No trades hoy`, 'a')
    expect(x.noTradeDays).toHaveLength(1)
    expect(x.trades).toHaveLength(0)
  })
  it('reporta fechas y PnL inválidos y filas desalineadas', () => {
    const x = parseEodCsv(`${HEADER}\n31/02/2026,,"$1,00",1\n07/12/2026,,abc,1\n08/12/2026,$1.000,50,$5,00,1,,,,,OK,`, 'a')
    expect(x.errors).toHaveLength(3)
    expect(x.errors[2]).toMatch(/comillas/)
  })
  it('funciona con separador ;', () => {
    const x = parseEodCsv(`${HEADER.replaceAll(',', ';')}\n01/12/2026;$25.000,00;$10,00;1;;;;;OK;`, 'a')
    expect(x.trades[0].pnl).toBe(10)
  })
  it('sin columnas obligatorias devuelve error', () => {
    expect(parseEodCsv('foo,bar\n1,2', 'a').errors[0]).toMatch(/columnas/)
  })
})

describe('filterNewEod', () => {
  it('no duplica días ya importados en la misma cuenta', () => {
    const first = parseEodCsv(EOD, 'acc')
    const existingTrades = first.trades.map((t, i) => ({ ...t, id: String(i) }))
    const existingDays = first.noTradeDays.map((d, i) => ({ ...d, id: `d${i}` }))
    const again = filterNewEod(parseEodCsv(EOD, 'acc'), existingTrades, existingDays)
    expect(again.skipped).toBe(5)
    expect(again.trades).toHaveLength(0)
    expect(filterNewEod(parseEodCsv(EOD, 'otra'), existingTrades, existingDays).skipped).toBe(0)
  })
})
