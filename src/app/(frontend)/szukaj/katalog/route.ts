import { getCatalogIndex } from '@/lib/catalogIndex'

// Zapisywany jak strony sklepu: odświeża się po zmianie w panelu i najpóźniej co 5 minut (ceny promocyjne mają terminy).
export const dynamic = 'force-static'
export const revalidate = 300

/** Cała oferta w skrócie — wyszukiwarka i ulubione pobierają ją raz i działają dalej bez czekania. */
export async function GET() {
  return Response.json(await getCatalogIndex())
}
