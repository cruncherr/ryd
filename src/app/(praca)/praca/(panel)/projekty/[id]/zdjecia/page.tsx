import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { Photos } from '@/components/projects/Photos'
import { requireOwner } from '@/lib/production/session'
import { loadPhotos, loadProject } from '@/lib/projects/store'

export const metadata: Metadata = { title: 'Zdjęcia i rysunki' }
/** Odczyt zdjęcia trwa dłużej niż zwykła strona. */
export const maxDuration = 180

export default async function ProjectPhotosPage({ params }: PageProps<'/praca/projekty/[id]/zdjecia'>) {
  await requireOwner()
  const project = await loadProject(Number((await params).id))
  if (!project) notFound()
  const { doc, design } = project
  return <Photos canRead={Boolean(process.env.AI_GATEWAY_MODEL)} design={design} id={doc.id} photos={await loadPhotos(doc.id)} revision={doc.revision} />
}
