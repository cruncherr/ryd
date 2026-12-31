import type { PageProps } from '@/lib/nav'
import { notFound } from '@/lib/nav'

import { Editor } from '@/components/Editor'
import { loadProject, loadSavedCabinets } from '@/lib/store'


export default async function ProjectEditorPage({ params }: PageProps) {
  const project = await loadProject(Number((await params).id))
  if (!project) notFound()
  const { doc, design, catalog, pricing } = project
  return <Editor catalog={catalog} design={design} id={doc.id} key={doc.id} library={await loadSavedCabinets()} pricing={pricing} revision={doc.revision} />
}
