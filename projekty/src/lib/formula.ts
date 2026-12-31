/**
 * Formuły wymiarów: „szerokość/2”, „bok_lewy.X + bok_lewy.grubość + 300”.
 * Własny mały kalkulator zamiast `eval`: przyjmuje tylko liczby, nazwy, + - * / nawiasy oraz min, max i zaokr.
 */

/** Wielkość liter i polskie znaki nie mają znaczenia: „Półka_1” to to samo co „polka_1”. */
export const norm = (value: string): string => value.trim().toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '')

export type Lookup = (name: string, field: string | null) => number

const TOKEN = /\s*(?:(\d+(?:[.,]\d+)?)|([\p{L}_][\p{L}\p{N}_]*)|([-+*/().;−–×]))/uy
const FUNCTIONS: Record<string, (...values: number[]) => number> = { min: Math.min, max: Math.max, zaokr: (value) => Math.round(value) }

type Token = { kind: 'number'; value: number } | { kind: 'name'; value: string } | { kind: 'sign'; value: string }

function read(text: string): Token[] {
  const tokens: Token[] = []
  TOKEN.lastIndex = 0
  while (text.slice(TOKEN.lastIndex).trim()) {
    const from = TOKEN.lastIndex
    const match = TOKEN.exec(text)
    if (!match) throw new Error(`Nie rozumiem „${text.slice(from).trim().slice(0, 12)}”.`)
    if (match[1]) tokens.push({ kind: 'number', value: Number(match[1].replace(',', '.')) })
    else if (match[2]) tokens.push({ kind: 'name', value: match[2] })
    else tokens.push({ kind: 'sign', value: match[3]!.replace(/[−–]/, '-').replace('×', '*') })
  }
  return tokens
}

const unknown: Lookup = (name) => {
  throw new Error(`Nie znam nazwy „${name}”.`)
}

export function evaluate(text: string, lookup: Lookup = unknown): number {
  const tokens = read(text)
  let at = 0
  const sign = (value: string) => tokens[at]?.kind === 'sign' && tokens[at]!.value === value && Boolean(++at)
  const expect = (value: string) => {
    if (!sign(value)) throw new Error(`W formule brakuje „${value}”.`)
  }
  const atom = (): number => {
    if (sign('-')) return -atom()
    if (sign('+')) return atom()
    if (sign('(')) {
      const value = sum()
      expect(')')
      return value
    }
    const token = tokens[at]
    if (!token || token.kind === 'sign') throw new Error('Formuła jest niedokończona.')
    at += 1
    if (token.kind === 'number') return token.value
    const call = FUNCTIONS[norm(token.value)]
    if (call && sign('(')) {
      const values = [sum()]
      while (sign(';')) values.push(sum())
      expect(')')
      return call(...values)
    }
    if (!sign('.')) return lookup(token.value, null)
    const field = tokens[at]
    if (field?.kind !== 'name') throw new Error(`Po „${token.value}.” podaj X, Y, Z, grubość, długość albo szerokość.`)
    at += 1
    return lookup(token.value, field.value)
  }
  const product = (): number => {
    let value = atom()
    for (;;) {
      if (sign('*')) value *= atom()
      else if (sign('/')) value /= atom()
      else return value
    }
  }
  const sum = (): number => {
    let value = product()
    for (;;) {
      if (sign('+')) value += product()
      else if (sign('-')) value -= product()
      else return value
    }
  }
  const value = sum()
  if (at < tokens.length) throw new Error('W formule jest coś zbędnego na końcu.')
  if (!Number.isFinite(value)) throw new Error('Formuła dzieli przez zero.')
  return value
}

/** Wpis w polu liczby: „650”, „600/2”, a „+200” i „-123” zmieniają obecną wartość. `null` = nie da się policzyć. */
export function typed(text: string, current: number | null): number | null {
  const clean = text.replace(/[\u00a0]/g, ' ').trim()
  try {
    const value = evaluate(clean.replace(/(\d)\s+(?=\d)/g, '$1'))
    return /^[-+−–]/.test(clean) && current !== null ? current + value : value
  } catch {
    return null
  }
}
