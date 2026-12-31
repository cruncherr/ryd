import type { PageProps } from '@/lib/nav'
import { notFound } from '@/lib/nav'

import { ClientForm, DeleteProject } from '@/components/ClientForm'
import { clientName, loadProject } from '@/lib/store'


export default async function ProjectClientPage({ params }: PageProps) {
  const project = await loadProject(Number((await params).id))
  if (!project) notFound()
  const { doc } = project
  const { title, firstName, lastName, street, postalCode, city } = doc
  return (
    <div className="mx-auto max-w-2xl">
      <h2 className="display-4 mb-5">Dane klienta</h2>
      <ClientForm client={{ title, firstName, lastName, street, postalCode, city, phone: doc.phone ?? '', email: doc.email ?? '' }} id={doc.id} />
      <div className="mt-12 border-t border-line pt-6">
        <DeleteProject id={doc.id} name={`${clientName(doc)} · ${title}`} />
      </div>
    </div>
  )
}
