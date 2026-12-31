import { z } from 'zod'

const share = z.number().min(0).max(1)

/** Wymiar zaznaczony na zdjęciu: odcinek (ułamki szerokości i wysokości zdjęcia) i jego długość w milimetrach. */
export const markSchema = z.object({ id: z.string().min(1).max(64), x1: share, y1: share, x2: share, y2: share, length: z.number().int().min(1).max(30000) })
export type Mark = z.infer<typeof markSchema>
export const marksSchema = z.array(markSchema).max(60)

export const parseMarks = (value: unknown): Mark[] => {
  const parsed = marksSchema.safeParse(value)
  return parsed.success ? parsed.data : []
}

const round = (value: number): number => Math.round(value * 10) / 10

/** Nakładka z wymiarami do wtopienia w zdjęcie przed odczytem. Zawiera wyłącznie liczby. */
export function marksSvg(marks: Mark[], width: number, height: number): string {
  const unit = Math.max(width, height) / 100
  const lines = marks.map((mark) => {
    const [x1, y1, x2, y2] = [mark.x1 * width, mark.y1 * height, mark.x2 * width, mark.y2 * height].map(round) as [number, number, number, number]
    const [cx, cy] = [round((x1 + x2) / 2), round((y1 + y2) / 2)]
    const label = String(mark.length)
    const w = round(label.length * unit * 1.5 + unit * 1.5)
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#e11900" stroke-width="${round(unit * 0.35)}"/><circle cx="${x1}" cy="${y1}" r="${round(unit * 0.6)}" fill="#e11900"/><circle cx="${x2}" cy="${y2}" r="${round(unit * 0.6)}" fill="#e11900"/><rect x="${round(cx - w / 2)}" y="${round(cy - unit * 1.6)}" width="${w}" height="${round(unit * 3.2)}" fill="#fff" stroke="#e11900"/><text x="${cx}" y="${round(cy + unit * 0.85)}" font-family="sans-serif" font-size="${round(unit * 2.4)}" text-anchor="middle" fill="#111">${label}</text>`
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${lines.join('')}</svg>`
}
