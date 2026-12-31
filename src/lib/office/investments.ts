import type { Proposal } from '@/payload-types'

export const linesOf = (text: string | null | undefined): string[] =>
  (text ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)

/** Suma kosztów zaakceptowanych i wdrożonych, osobno jednorazowych i miesięcznych. */
export function acceptedCosts(proposals: Array<Pick<Proposal, 'status' | 'oneOff' | 'monthly'>>): { oneOff: number; monthly: number; count: number } {
  const accepted = proposals.filter((item) => item.status === 'accepted' || item.status === 'done')
  return {
    count: accepted.length,
    oneOff: accepted.reduce((sum, item) => sum + (item.oneOff ?? 0), 0),
    monthly: accepted.reduce((sum, item) => sum + (item.monthly ?? 0), 0),
  }
}
