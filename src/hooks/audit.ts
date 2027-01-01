import type { CollectionConfig, GlobalConfig, Payload, PayloadRequest } from 'payload'

import { runAfterResponse } from '@/lib/afterResponse'
import { logEvent, type AuditEvent } from '@/lib/security/log'

/**
 * Dopisuje do dziennika każdą zmianę zrobioną przez zalogowaną osobę w panelu albo przez API.
 * Zapisujemy nazwy zmienionych pól, nigdy ich treść — w dzienniku nie ma więc danych klientów ani haseł.
 * Zmiany robione przez sam sklep (zamówienia klientów, dane startowe) nie mają zalogowanej osoby i tu nie trafiają.
 */
const SKIP = new Set(['visits', 'counters', 'audit-log', 'payload-locked-documents', 'payload-preferences', 'payload-migrations'])
/** Pola techniczne, które zmieniają się przy każdym zapisie. */
const NOISE = new Set(['updatedAt', 'createdAt', 'sessions', 'loginAttempts', 'lockUntil', 'priceHistory', '_status', 'hash', 'salt'])

const who = (req: PayloadRequest): string | null => {
  const user = req.user
  if (!user) return null
  const name = 'name' in user && typeof user.name === 'string' && user.name.trim() ? user.name.trim() : null
  return name ?? ('email' in user && user.email ? String(user.email) : `konto ${user.id}`)
}

/**
 * Wpis powstaje dopiero po zapisaniu zmiany. Gdyby czekał na niego w jej trakcie, jedna zmiana zajmowałaby naraz
 * dwa połączenia z bazą i przy większym ruchu zmiany czekałyby na siebie nawzajem bez końca.
 */
const logLater = (payload: Payload, event: AuditEvent): void => runAfterResponse(payload, () => logEvent(payload, event))

type Doc = Record<string, unknown>

export function changedFields(before: Doc | undefined, after: Doc): string[] {
  if (!before) return []
  return Object.keys(after).filter((key) => !NOISE.has(key) && JSON.stringify(before[key]) !== JSON.stringify(after[key]))
}

const nameOf = (doc: Doc, field?: string): string => {
  const value = (field && doc[field]) || doc.title || doc.name || doc.id
  return typeof value === 'string' || typeof value === 'number' ? String(value).slice(0, 80) : ''
}

const labelOf = (config: CollectionConfig): string => {
  const singular = config.labels?.singular
  return typeof singular === 'string' ? singular : config.slug
}

export const withAudit = (collections: CollectionConfig[]): CollectionConfig[] =>
  collections.map((config) => {
    if (SKIP.has(config.slug)) return config
    const label = labelOf(config)
    const title = config.admin?.useAsTitle
    return {
      ...config,
      hooks: {
        ...config.hooks,
        afterChange: [
          ...(config.hooks?.afterChange ?? []),
          async ({ doc, previousDoc, operation, req }) => {
            const actor = who(req)
            if (!actor) return doc
            const fields = operation === 'update' ? changedFields(previousDoc as Doc, doc as Doc) : []
            if (operation === 'update' && fields.length === 0) return doc
            const verb = operation === 'create' ? 'dodano' : `zmieniono: ${fields.slice(0, 8).join(', ')}${fields.length > 8 ? '…' : ''}`
            logLater(req.payload, { who: actor, what: `${label} „${nameOf(doc as Doc, title)}” — ${verb}`, kind: config.slug === 'users' ? 'security' : 'change' })
            return doc
          },
        ],
        afterDelete: [
          ...(config.hooks?.afterDelete ?? []),
          async ({ doc, req }) => {
            const actor = who(req)
            if (actor) logLater(req.payload, { who: actor, what: `${label} „${nameOf(doc as Doc, title)}” — usunięto`, kind: config.slug === 'users' ? 'security' : 'change' })
            return doc
          },
        ],
        // Logowań pracowników nie zapisujemy: to byłoby śledzenie ludzi, a nie ochrona danych.
        ...(config.slug === 'users'
          ? {
              afterLogin: [
                ...(config.hooks?.afterLogin ?? []),
                async ({ user, req }) => {
                  const actor = who({ ...req, user } as PayloadRequest) ?? label
                  logLater(req.payload, { who: actor, what: 'Logowanie szefa', kind: 'login' })
                  return user
                },
              ],
            }
          : {}),
      },
    }
  })

export const withGlobalAudit = (globals: GlobalConfig[]): GlobalConfig[] =>
  globals.map((config) => ({
    ...config,
    hooks: {
      ...config.hooks,
      afterChange: [
        ...(config.hooks?.afterChange ?? []),
        async ({ doc, previousDoc, req }) => {
          const actor = who(req)
          const fields = actor ? changedFields(previousDoc as Doc, doc as Doc) : []
          if (actor && fields.length > 0) {
            logLater(req.payload, { who: actor, what: `${typeof config.label === 'string' ? config.label : config.slug} — zmieniono: ${fields.slice(0, 8).join(', ')}`, kind: 'change' })
          }
          return doc
        },
      ],
    },
  }))
