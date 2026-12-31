import { SEGMENTS, type Segment } from './parts'

export type NewPerson = { name: string; segments: Segment[] }

/** Dział rozpoznajemy po początku słowa, więc „stolarz”, „stolarnia” i „Stol.” znaczą to samo. */
const STEMS: Array<[RegExp, Segment]> = [
  [/^stol/, 'stolarnia'],
  [/^(wykl|piank)/, 'wyklejarnia'],
  [/^(szy|szw|kraw|kroj)/, 'szycie'],
  [/^tap/, 'tapicernia'],
]

/** Lista osób po jednej w linii: „Jan Kowalski: stolarnia, tapicernia”. */
export function parsePeople(text: string): { ok: true; people: NewPerson[] } | { ok: false; message: string } {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
  if (lines.length === 0) return { ok: false, message: 'Wpisz co najmniej jedną osobę.' }
  if (lines.length > 50) return { ok: false, message: 'Najwyżej 50 osób naraz.' }
  const people: NewPerson[] = []
  for (const [index, line] of lines.entries()) {
    const [name = '', places = ''] = line.split(/\s*[:;\t]\s*|\s+[–—-]\s+/, 2)
    const segments = new Set<Segment>()
    for (const word of places.toLowerCase().split(/[\s,+/]+/).filter((part) => part && part !== 'i')) {
      const match = STEMS.find(([pattern]) => pattern.test(word))
      if (!match) return { ok: false, message: `Linia ${index + 1}: nie znam działu „${word}”. Wpisz: ${SEGMENTS.map(({ label }) => label.toLowerCase()).join(', ')}.` }
      segments.add(match[1])
    }
    if (name.length < 2) return { ok: false, message: `Linia ${index + 1}: brakuje imienia.` }
    if (segments.size === 0) return { ok: false, message: `Linia ${index + 1}: dopisz dział po dwukropku, np. „${name}: stolarnia”.` }
    people.push({ name: name.slice(0, 80), segments: SEGMENTS.map(({ value }) => value).filter((value) => segments.has(value)) })
  }
  return { ok: true, people }
}
