import { csvCell } from '@/lib/production/reports'

/** Tabela do Excela lub Arkuszy: średniki, polskie przecinki, kodowanie z polskimi znakami. */
export const csv = (head: string[], rows: Array<Array<string | number>>): string =>
  `\uFEFF${[head, ...rows.map((row) => row.map((cell) => (typeof cell === 'number' ? cell.toFixed(2).replace('.', ',') : cell)))].map((line) => line.map(csvCell).join(';')).join('\r\n')}\r\n`

export const csvResponse = (body: string, name: string): Response =>
  new Response(body, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${name}"`, 'Cache-Control': 'no-store' } })
