# Journal de trading

Dashboard de diario de trading (futuros MNQ/ES) con soporte de múltiples cuentas. **La única estrategia es Candle Range Theory (CRT) de Willstreet**: playbooks, liquidez y desglose están pensados para CRT. Todo es local: sin backend, datos en `localStorage`.

## Stack
Vite + React 19 + TypeScript · Tailwind CSS v4 (`@tailwindcss/vite`, tokens en `@theme` de `src/index.css`) · Recharts · Zustand (`persist`) · date-fns · lucide-react · Vitest.

## Comandos
- `npm run dev` · `npm run build` (tsc + vite) · `npm test` (vitest) · `npm run lint`

## Reglas clave
1. **Las métricas salen solo de `src/lib/metrics.ts`** (funciones puras, con tests en `metrics.test.ts`). Los componentes nunca recalculan winrate, profit factor, RR, etc. Cualquier cambio de fórmula lleva test.
2. **Alcance de datos único:** `useScope()` (`src/lib/useScope.ts`) filtra por modo activo + cuenta seleccionada (`'all'` o `accountId`) y devuelve trades y métricas. Todo el panel lo consume, así cambiar de cuenta recalcula todo al instante. No dupliques estado derivado en el store.
3. **Multicuenta sin límite:** todo se indexa por `accountId`; nada de cuentas fijas en el código. Eliminar una cuenta elimina sus trades (siempre con `ConfirmDialog`).
4. **Modelos** (`src/types.ts`): `Account { id, name, initialBalance, mode: 'sim'|'live', status: 'active'|'passed'|'failed'|'funded' }`.
   `Trade`: núcleo obligatorio `{ id, accountId, symbol, setup, session, pnl, riskDollars, closedAt (ISO) }` (lo único que usa `metrics.ts`) + registro detallado **todo opcional** (dirección, precios, SL/objetivo, tamaño, R:R, horas, parciales/añadidos, MAE/MFE, motivo de salida, `playbook`, `liquidityTargets`, `crtConfluences/Confirmations/Context`, `revenge`, `emotions`, `grade`, `notes`, `images`). Los campos nuevos siempre opcionales: los datos antiguos e importados deben seguir siendo válidos. `setup` = primer playbook.
   `NoTradeDay { id, accountId, date, reason, note, images? }` vive en `noTradeDays`, **separado de `trades`**: nunca entra en métricas ni en el conteo G/P. Sin `enum` (el tsconfig usa `erasableSyntaxOnly`): usa uniones de strings.
5. **Persistencia:** clave `journal:v1` en `localStorage` (accounts, trades, mode, selected, checklist). Los datos de ejemplo (`src/lib/seed.ts`) solo se cargan si no hay nada guardado. Cambios de forma de datos → subir versión de la clave o migrar. Export/Import JSON en la barra superior (`parseBackup` en `store.ts` valida antes de reemplazar).
6. **Dinero:** `pnl` con signo (negativo = pérdida), `riskDollars` ≥ 0. Breakeven (pnl = 0) no cuenta como ganada ni perdida. Profit factor/payoff `null` = sin pérdidas (se muestra ∞).

## Registrar operación (`src/components/trade/`)
- Modal de dos columnas: izquierda con scroll (tarjetas), derecha `ImagePanel` fija. Pestañas **Básico / Avanzado / Día sin operar**; Avanzado añade parciales/añadidos, MAE/MFE, desglose CRT y psicología (bloques ocultables en "Ajustes del registro", persistidos en `recordSettings`).
- **Derivados por operación** (P&L, R:R previsto/realizado, riesgo $) en `lib/tradeCalc.ts` (`calcTrade`, con tests). Los campos calculados se muestran con la marca "auto" y **nunca pisan lo que el usuario escribe**: el flag `*Touched` decide si manda el valor manual o el calculado. P&L automático solo si el símbolo está en `POINT_VALUE` (`lib/crt.ts`); si no, P&L manual.
- Las horas se interpretan en **hora de Nueva York**; `sessionFromTime` rellena la sesión (Asia/London/NY AM/NY PM) mientras el usuario no la haya elegido a mano.
- Catálogos de tags (playbook, liquidez, confluencias, confirmaciones, contexto, emociones, motivos de salida/sin operar) en `store.tags`, con valores CRT por defecto en `lib/crt.ts` y editables por el usuario (se persisten). Borrar un tag del catálogo no toca las operaciones ya guardadas.
- **Imágenes**: se redimensionan (≤1400px) y recomprimen a JPEG (`lib/images.ts`) y se guardan como data URL dentro de la operación (máx. 8). `localStorage` ronda 5 MB: antes de guardar se comprueba un presupuesto de ~4,5 MB y, si no cabe, se avisa en vez de perder datos. Si hacen falta muchas capturas, migrar a IndexedDB.
- Importar CSV (`lib/csv.ts`, `parseImportCsv` detecta el formato por la cabecera). Dos formatos:
  - **Resumen diario EOD** (`Día / Fecha, Balance Inicial ($), PnL Neto Día ($), Nº Trades, Balance EOD ($), …, Estado, Notas`): fechas `DD/MM/YYYY`, importes `$25.000,00` / `-$235,50` (`parseMoney`). Filas sin fecha se ignoran. PnL ≠ 0 → un `Trade` con `source: 'eod'` y `symbol: 'EOD'` (**un registro por día, cuenta como 1 operación en winrate/PF**, no N). PnL = 0 sin actividad (Nº Trades = 0 o nota "Sin operaciones"/"No trades") → `NoTradeDay`. PnL = 0 con trades hechos → registro break-even. Reimportar no duplica (misma cuenta y fecha, `filterNewEod`). Los importes con coma decimal deben ir entre comillas (o usar `;` como separador).
  - **Lista de operaciones**: columnas `symbol,date` obligatorias + `direction, entry, exit, stop, target, size, pnl, risk, entryTime, exitTime, name`; calcula P&L si falta y se puede.

## Estética (estilo LiquidJournal: bento claro y minimalista)
- Tokens en `@theme` de `src/index.css`: fondo `#F4F5F7`, tarjetas blancas con degradado vertical casi imperceptible, borde 1px `#E8E9EC`, sombra mínima, esquinas `rounded-2xl`/`3xl`. Tinta `#111318`, etiquetas `#6B7280`. Clases: `.bento` (tarjeta principal), `.card`, `.eyebrow` (etiqueta mayúsculas), `.pill`, `.btn`, `.input`.
- Gráficas **monocromas** (línea/barras `ink`, perdedoras en gris `soft`); verde/rojo solo en cifras de P&L vía `pnlColor()`. Hex de Recharts/SVG en `src/lib/theme.ts` (mismos valores que los tokens).
- **Números y P&L siempre con `.num`** (tabular-nums). Formato en-US en `src/lib/format.ts` (`$1,595`, decimales con punto). Interfaz en español.
- **Ocultar P&L:** toda cifra monetaria lleva la clase `.money`; `data-hide-money` en la raíz (estado en `lib/ui.ts`, no en el store del diario) las difumina. Cifras monetarias nuevas deben llevar `.money`.
- Layout: barra superior de una línea (pestañas con iconos · marca "Journal" + modo · exportar/importar), izquierda "Mesa" (cuentas + pill de modo abajo), centro hero + Rendimiento + gráficas, derecha secciones colapsables (El plan / Checklist / Sesión; estado en `lib/ui.ts`) y operaciones recientes. La variación del hero es de los últimos 7 días (`pnl7Pct` en `useScope`).

## Estructura
`src/store.ts` (estado + acciones) · `src/lib/` (metrics, tradeCalc, crt, csv, images, format, seed, theme, ui, useScope) · `src/components/` (TopBar, AccountsSidebar, HeaderPnL, StatCards, PnLChart, WeeklySummary, RightPanel, modales, `trade/` = formulario de registro).
Las pestañas Diario / Estrategia / Análisis son placeholders por ahora; solo "Panel" está implementado.
