import { nodemailerAdapter } from '@payloadcms/email-nodemailer'
import type { Payload, SendEmailOptions } from 'payload'

/** Skrzynka sklepu: najpierw ta z ustawień hostingu (zmienne SMTP_*), a gdy jej nie ma, ta wpisana przez szefa. */
export type MailboxConfig = { host: string; port: number; user: string; password: string; address: string }

export const isHostingMailbox = (): boolean => Boolean(process.env.SMTP_HOST?.trim() && process.env.SMTP_FROM?.trim())

export async function savedMailbox(payload: Payload): Promise<MailboxConfig | null> {
  try {
    const { host, port, user, secret, address } = await payload.findGlobal({ slug: 'mailbox', depth: 0 })
    if (!host || !port || !user || !secret || !address) return null
    return { host, port, user, address, password: payload.decrypt(secret) }
  } catch (error) {
    // Zmieniony klucz serwera: hasła nie da się już odczytać, więc szef wpisuje je jeszcze raz.
    payload.logger.error({ err: error }, 'Nie udało się odczytać skrzynki pocztowej sklepu')
    return null
  }
}

export const isEmailConfigured = async (payload: Payload): Promise<boolean> => isHostingMailbox() || (await savedMailbox(payload)) !== null

/** Adres, z którego wychodzą wiadomości. `null` oznacza, że sklep nie ma jeszcze skrzynki. */
export async function senderAddress(payload: Payload): Promise<string | null> {
  return isHostingMailbox() ? (process.env.SMTP_FROM ?? null) : ((await savedMailbox(payload))?.address ?? null)
}

/** Wysyła jedną wiadomość przez podaną skrzynkę. Błąd logowania albo połączenia trafia do wywołującego. */
export async function sendThrough(payload: Payload, box: MailboxConfig, message: SendEmailOptions): Promise<void> {
  const adapter = await nodemailerAdapter({
    defaultFromAddress: box.address,
    defaultFromName: 'VELURO',
    skipVerify: true,
    transportOptions: {
      host: box.host,
      port: box.port,
      secure: box.port === 465,
      // Na porcie 587 hasło wolno wysłać dopiero po zaszyfrowaniu połączenia.
      requireTLS: box.port !== 465,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
      auth: { user: box.user, pass: box.password },
    },
  })
  await adapter({ payload }).sendEmail(message)
}

export async function sendFromShop(payload: Payload, message: SendEmailOptions): Promise<boolean> {
  if (isHostingMailbox()) {
    await payload.sendEmail(message)
    return true
  }
  const box = await savedMailbox(payload)
  if (!box) return false
  await sendThrough(payload, box, message)
  return true
}

/** Serwery poczty wychodzącej popularnych skrzynek. Przy własnej domenie serwer podaje hosting poczty. */
export const MAIL_SERVERS: Record<string, string> = {
  'gmail.com': 'smtp.gmail.com',
  'o2.pl': 'poczta.o2.pl',
  'tlen.pl': 'poczta.o2.pl',
  'wp.pl': 'smtp.wp.pl',
  'onet.pl': 'smtp.poczta.onet.pl',
  'op.pl': 'smtp.poczta.onet.pl',
  'interia.pl': 'poczta.interia.pl',
}

/** Co poszło nie tak przy próbie, zwykłymi słowami. */
export function mailboxProblem(error: unknown): string {
  const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : ''
  if (code === 'EAUTH') return 'Skrzynka odrzuciła login albo hasło. Gmail, O2 i WP wymagają osobnego hasła dla aplikacji, które tworzysz w ustawieniach poczty.'
  if (code === 'EDNS' || code === 'ENOTFOUND') return 'Nie ma takiego serwera poczty. Sprawdź jego nazwę u dostawcy skrzynki.'
  if (['ETIMEDOUT', 'ECONNECTION', 'ESOCKET', 'ECONNREFUSED', 'ETLS'].includes(code)) return 'Serwer poczty nie odpowiada. Sprawdź nazwę serwera i port.'
  return 'Nie udało się wysłać próbnej wiadomości. Sprawdź dane skrzynki.'
}
