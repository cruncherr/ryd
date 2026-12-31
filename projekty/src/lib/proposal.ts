import { z } from 'zod'

import { TEMPLATE_KEYS, template } from './library'
import { freeOffset } from './room'
import { designSchema, WALLS, type Cabinet, type Design, type Opening } from './types'

/**
 * Propozycja projektu odczytana ze zdjęcia. Czego nie widać, zostaje puste, a co niepewne, jest oznaczone.
 * Projekt powstaje dopiero z wartości zatwierdzonych przez człowieka.
 */

const size = z.number().nullable()

export const answerSchema = z.object({
  copies: size,
  room: z.object({ width: size, depth: size, height: size, sure: z.boolean() }),
  openings: z.array(z.object({ kind: z.enum(['window', 'door', 'obstacle']), wall: z.enum(WALLS), offset: size, elevation: size, width: size, height: size, sure: z.boolean() })),
  cabinets: z.array(
    z.object({
      template: z.enum(TEMPLATE_KEYS as [string, ...string[]]),
      name: z.string(),
      wall: z.enum(WALLS),
      offset: size,
      width: size,
      height: size,
      depth: size,
      elevation: size,
      doors: size,
      drawers: size,
      shelves: size,
      sure: z.boolean(),
    }),
  ),
  notes: z.array(z.string()),
})

export type Answer = z.infer<typeof answerSchema>
export type ProposalOpening = Answer['openings'][number] & { id: string }
export type ProposalCabinet = Answer['cabinets'][number] & { id: string }
export type Proposal = { copies: number | null; room: Answer['room']; openings: ProposalOpening[]; cabinets: ProposalCabinet[]; notes: string[] }

const finite = (value: number | null, min: number, max: number): number | null => {
  if (value === null || !Number.isFinite(value)) return null
  const rounded = Math.round(value)
  return rounded >= min && rounded <= max ? rounded : null
}

/** Odrzuca wartości niemożliwe — model może się pomylić o rząd wielkości. */
export function cleanAnswer(answer: Answer): Proposal {
  // Wymiar spoza zakresu znika z pola, więc zostawiamy po nim ślad: listwa na całą ścianę musi zostać podzielona.
  const rejected = answer.cabinets.slice(0, 80).flatMap((item, index) =>
    ([['width', 'szerokość', 4000], ['height', 'wysokość', 3000], ['depth', 'głębokość', 1200]] as const).flatMap(([key, label, max]) => {
      const value = item[key]
      return value !== null && value > max ? [`Szafka ${index + 1}${item.name.trim() ? ` (${item.name.trim().slice(0, 60)})` : ''}: odczytana ${label} ${Math.round(value)} mm nie mieści się w jednym elemencie. Podziel go na kilka.`] : []
    }),
  )
  return {
    copies: finite(answer.copies, 1, 100),
    room: { width: finite(answer.room.width, 300, 20000), depth: finite(answer.room.depth, 300, 20000), height: finite(answer.room.height, 1000, 6000), sure: answer.room.sure },
    openings: answer.openings.slice(0, 30).map((item, index) => ({
      ...item,
      id: `o${index + 1}`,
      offset: finite(item.offset, 0, 20000),
      elevation: finite(item.elevation, 0, 5000),
      width: finite(item.width, 10, 10000),
      height: finite(item.height, 10, 5000),
    })),
    cabinets: answer.cabinets.slice(0, 80).map((item, index) => ({
      ...item,
      id: `s${index + 1}`,
      name: item.name.trim().slice(0, 80),
      offset: finite(item.offset, 0, 20000),
      width: finite(item.width, 10, 4000),
      height: finite(item.height, 10, 3000),
      depth: finite(item.depth, 10, 1200),
      elevation: finite(item.elevation, 0, 3000),
      doors: finite(item.doors, 0, 8),
      drawers: finite(item.drawers, 0, 8),
      shelves: finite(item.shelves, 0, 12),
    })),
    notes: [...rejected, ...answer.notes].map((note) => note.trim().slice(0, 300)).filter(Boolean).slice(0, 30),
  }
}

/** Zatwierdzona propozycja staje się projektem. Brakujące wymiary szafek pochodzą z szablonu. */
export function applyProposal(proposal: Proposal, base: Design, replace: boolean, newId: () => string): Design {
  const design: Design = {
    ...base,
    copies: proposal.copies ?? base.copies,
    room: { width: proposal.room.width ?? base.room.width, depth: proposal.room.depth ?? base.room.depth, height: proposal.room.height ?? base.room.height },
    openings: replace ? [] : [...base.openings],
    cabinets: replace ? [] : [...base.cabinets],
  }
  for (const item of proposal.openings) {
    if (item.width === null || item.height === null) continue
    const opening: Opening = { id: newId(), kind: item.kind, wall: item.wall, offset: item.offset ?? 0, elevation: item.elevation ?? (item.kind === 'window' ? 900 : 0), width: item.width, height: item.height, depth: item.kind === 'obstacle' ? 100 : 0 }
    design.openings.push(opening)
  }
  for (const item of proposal.cabinets) {
    const found = template(item.template)
    if (!found) continue
    const { shape } = found
    const next: Omit<Cabinet, 'offset'> = {
      ...shape,
      id: newId(),
      wall: item.wall,
      gap: 0,
      name: item.name || shape.name,
      width: item.width ?? shape.width,
      height: item.height ?? shape.height,
      depth: item.depth ?? shape.depth,
      elevation: item.elevation ?? shape.elevation,
      sections: shape.sections.map((section) => {
        const count = section.kind === 'doors' ? item.doors : section.kind === 'drawers' ? item.drawers : null
        const shelves = section.kind === 'doors' || section.kind === 'open' ? item.shelves : null
        return { ...section, count: count || section.count, shelves: shelves ?? section.shelves }
      }),
    }
    design.cabinets.push({ ...next, offset: item.offset ?? freeOffset(design, next) })
  }
  return designSchema.parse(design)
}
