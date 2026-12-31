import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { Editor } from '@/components/projects/Editor'
import { requireOwner } from '@/lib/production/session'
import { loadProject, loadSavedCabinets } from '@/lib/projects/store'

export const metadata: Metadata = { title: 'Projekt 3D' }

export default async function ProjectEditorPage({ params }: PageProps<'/praca/projekty/[id]'>) {
  await requireOwner()
  const project = await loadProject(Number((await params).id))
  if (!project) notFound()
  const { doc, design, catalog, pricing } = project
  return <Editor catalog={catalog} design={design} id={doc.id} key={doc.id} library={await loadSavedCabinets()} pricing={pricing} revision={doc.revision} />
}
