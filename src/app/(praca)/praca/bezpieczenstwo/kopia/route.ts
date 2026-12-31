import { getPayloadClient } from '@/lib/payload'
import { today } from '@/lib/production/days'
import { getOwner } from '@/lib/production/session'
import { EXPORT_COLLECTIONS, EXPORT_GLOBALS, withoutSecrets } from '@/lib/security/export'
import { logEvent } from '@/lib/security/log'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

const PAGE = 200

/** Cała baza w jednym pliku JSON. Wysyłamy ją kawałkami, więc rozmiar nie ma znaczenia. */
export async function GET(request: Request): Promise<Response> {
  const owner = await getOwner()
  if (!owner) return new Response('Zaloguj się jako właściciel.', { status: 401 })
  // Pobranie tylko z naszej strony: obca strona nie uruchomi go w tle na koncie zalogowanego szefa.
  if (request.headers.get('sec-fetch-site') === 'cross-site') return new Response('Pobierz plik ze strony Bezpieczeństwo.', { status: 403 })
  const payload = await getPayloadClient()
  await logEvent(payload, { who: owner.name, what: 'Pobrano kopię danych', kind: 'security' })

  async function* parts() {
    yield `{"sklep":"VELURO","utworzono":${JSON.stringify(new Date().toISOString())},"dane":{`
    for (const [index, slug] of EXPORT_COLLECTIONS.entries()) {
      yield `${index > 0 ? ',' : ''}${JSON.stringify(slug)}:[`
      let first = true
      for (let page = 1; ; page += 1) {
        const found = await payload.find({ collection: slug, depth: 0, limit: PAGE, page, sort: 'id' })
        for (const doc of found.docs) {
          yield `${first ? '' : ','}${JSON.stringify(withoutSecrets(doc))}`
          first = false
        }
        if (!found.hasNextPage) break
      }
      yield ']'
    }
    yield '},"ustawienia":{'
    for (const [index, slug] of EXPORT_GLOBALS.entries()) {
      yield `${index > 0 ? ',' : ''}${JSON.stringify(slug)}:${JSON.stringify(withoutSecrets(await payload.findGlobal({ slug, depth: 0 })))}`
    }
    yield '}}'
  }

  const encoder = new TextEncoder()
  const iterator = parts()
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { value, done } = await iterator.next()
        if (done) controller.close()
        else controller.enqueue(encoder.encode(value))
      } catch (error) {
        payload.logger.error({ err: error }, 'Błąd tworzenia kopii danych')
        controller.error(error)
      }
    },
  })
  return new Response(stream, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="veluro-kopia-${today()}.json"`,
      'Cache-Control': 'private, no-store',
    },
  })
}
