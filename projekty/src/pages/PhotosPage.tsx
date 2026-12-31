import type { PageProps } from '@/lib/nav'
import { notFound } from '@/lib/nav'

import { Photos } from '@/components/Photos'
import { inClaude } from '@/lib/claude'
import { loadPhotos, loadProject } from '@/lib/store'


export default async function ProjectPhotosPage({ params }: PageProps) {
  const project = await loadProject(Number((await params).id))
  if (!project) notFound()
  const { doc, design } = project
  return <Photos canRead={inClaude()} design={design} id={doc.id} photos={await loadPhotos(doc.id)} revision={doc.revision} />
}
