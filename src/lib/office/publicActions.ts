'use server'

import { getPayloadClient } from '@/lib/payload'
import { today } from '@/lib/production/days'
import { clientFingerprint, rateLimit } from '@/lib/rateLimit'

import { cleanCode, hashCode, newCode, REPORT_MAX, REPORT_MIN, REPORT_TOPICS, showCode } from './reports'

export type SendState = { code?: string; message?: string; draft?: { topic: string; text: string } } | null
export type ReadState = { message?: string; report?: { day: string; topic: string; status: string; text: string; reply: string | null } } | null

/** Zgłoszenie bez konta i bez śladu, kto je wysłał: zapisujemy temat, treść i dzień. */
export async function sendReport(_previous: SendState, form: FormData): Promise<SendState> {
  const topic = String(form.get('topic') ?? '')
  const text = String(form.get('text') ?? '').trim()
  const draft = { topic, text }
  const known = REPORT_TOPICS.find((item) => item.value === topic)
  if (!known) return { message: 'Wybierz temat.', draft }
  if (text.length < REPORT_MIN) return { message: 'Napisz, co się dzieje — choć jedno zdanie.', draft }
  if (text.length > REPORT_MAX) return { message: `Zgłoszenie może mieć najwyżej ${REPORT_MAX} znaków.`, draft }
  if (!rateLimit(`zgloszenie:${await clientFingerprint()}`, 6, 10 * 60_000)) return { message: 'Za dużo zgłoszeń naraz. Odczekaj 10 minut.', draft }
  const payload = await getPayloadClient()
  const code = newCode()
  try {
    await payload.create({ collection: 'reports', data: { day: today(), topic: known.value, message: text, status: 'new', codeHash: hashCode(code) }, depth: 0 })
  } catch (error) {
    payload.logger.error({ err: error }, 'Błąd zapisu zgłoszenia')
    return { message: 'Nie udało się wysłać. Sprawdź internet i spróbuj ponownie.', draft }
  }
  return { code: showCode(code) }
}

export async function readReport(_previous: ReadState, form: FormData): Promise<ReadState> {
  if (!rateLimit(`zgloszenie-kod:${await clientFingerprint()}`, 20, 10 * 60_000)) return { message: 'Za dużo prób. Odczekaj 10 minut.' }
  const code = cleanCode(form.get('code'))
  if (!code) return { message: 'Kod ma 16 znaków, np. ABCD-EFGH-JKLM-NPQR.' }
  const payload = await getPayloadClient()
  const found = await payload.find({ collection: 'reports', where: { codeHash: { equals: hashCode(code) } }, depth: 0, limit: 1 })
  const report = found.docs[0]
  if (!report) return { message: 'Nie ma zgłoszenia z tym kodem. Sprawdź, czy nie ma literówki.' }
  return {
    report: { day: report.day, topic: REPORT_TOPICS.find((item) => item.value === report.topic)?.label ?? '', status: report.status, text: report.message, reply: report.reply ?? null },
  }
}
