import { sql } from '@payloadcms/db-postgres'
import { commitTransaction, createLocalReq, initTransaction, killTransaction, type Payload, type PayloadRequest } from 'payload'

/** Komunikat przeznaczony dla użytkownika — reszta błędów dostaje ogólny opis. */
export class WorkError extends Error {}

/**
 * Wykonuje zmianę w jednej transakcji. `lock(nazwa)` ustawia kolejkę: dwie osoby, które w tej samej chwili
 * wpisują ten sam element zamówienia, zapisują się jedna po drugiej, więc nie policzy się on dwa razy.
 */
export async function inTransaction<T>(payload: Payload, run: (req: PayloadRequest, lock: (name: string) => Promise<void>) => Promise<T>): Promise<T> {
  const req = await createLocalReq({}, payload)
  await initTransaction(req)
  try {
    const id = await req.transactionID
    const db = id === undefined ? undefined : payload.db.sessions?.[id]?.db
    const lock = async (name: string) => {
      if (!db) throw new Error('Brak transakcji')
      await (db as typeof payload.db.drizzle).execute(sql`select pg_advisory_xact_lock(hashtextextended(${`produkcja:${name}`}, 0))`)
    }
    const result = await run(req, lock)
    await commitTransaction(req)
    return result
  } catch (error) {
    await killTransaction(req)
    throw error
  }
}
