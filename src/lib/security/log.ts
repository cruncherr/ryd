import type { Payload } from 'payload'

export type AuditEvent = { who: string; what: string; kind: 'login' | 'change' | 'security' }

/** Wpis do dziennika. Kłopot z dziennikiem nie może zatrzymać zmiany, którą opisuje — wtedy zostaje ślad w logach serwera. */
export async function logEvent(payload: Payload, { who, what, kind }: AuditEvent): Promise<void> {
  try {
    // Osobny zapis, poza transakcją zmiany: nie wydłuża jej i nie blokuje tabel.
    await payload.create({ collection: 'audit-log', data: { who: who.slice(0, 120), what: what.slice(0, 300), kind }, depth: 0 })
  } catch (error) {
    payload.logger.error({ err: error }, `Dziennik zmian: nie zapisano „${what}”`)
  }
}
