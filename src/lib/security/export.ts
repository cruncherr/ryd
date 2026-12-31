import type { CollectionSlug, GlobalSlug } from 'payload'

/** Co trafia do kopii danych. Bez anonimowych zgłoszeń, bo dokładna data mogłaby zdradzić autora. Pliki (zdjęcia, faktury) zostają w magazynie, w kopii są ich nazwy i adresy. */
export const EXPORT_COLLECTIONS = [
  'orders',
  'withdrawals',
  'messages',
  'reviews',
  'products',
  'fabrics',
  'categories',
  'campaigns',
  'discount-codes',
  'shipping-methods',
  'pages',
  'articles',
  'media',
  'employees',
  'work-days',
  'workshop-cards',
  'absences',
  'plan-steps',
  'payouts',
  'invoices',
  'invoice-files',
  'proposals',
  'audit-log',
  'visits',
  'users',
] as const satisfies readonly CollectionSlug[]

export const EXPORT_GLOBALS = ['settings', 'homepage', 'production'] as const satisfies readonly GlobalSlug[]

/** Tych pól nie wynosimy nawet do kopii: hasła, sesje i klucze dostępu. */
const SECRET = new Set(['hash', 'salt', 'sessions', 'resetPasswordToken', 'resetPasswordExpiration', 'totpSecret', 'recoveryCodes', 'calendarKey', 'reportKey', 'password', 'apiKey', 'codeHash', 'smtpPassword'])

export const withoutSecrets = (doc: object): Record<string, unknown> => Object.fromEntries(Object.entries(doc).filter(([key]) => !SECRET.has(key)))
