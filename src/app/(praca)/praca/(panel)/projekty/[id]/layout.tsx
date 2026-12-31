import Link from 'next/link'
import { notFound } from 'next/navigation'

import { ProjectNav } from '@/components/projects/ProjectNav'
import { StatusSelect } from '@/components/projects/Tasks'
import { requireOwner } from '@/lib/production/session'
import { clientAddress, clientName, loadProject } from '@/lib/projects/store'

/** Nagłówek z klientem jest na każdej stronie projektu, także na wydrukach. */
export default async function ProjectLayout({ children, params }: LayoutProps<'/praca/projekty/[id]'>) {
  await requireOwner()
  const project = await loadProject(Number((await params).id))
  if (!project) notFound()
  const { doc } = project
  return (
    <>
      <header className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <Link className="inline-flex min-h-9 items-center text-sm text-ink-soft underline underline-offset-4 print:hidden" href="/praca/projekty">
            Wszystkie projekty
          </Link>
          <h1 className="display-4">
            {clientName(doc)} · {doc.title}
          </h1>
          <p className="text-sm text-ink-soft">
            {clientAddress(doc)}
            {doc.phone && ` · tel. ${doc.phone}`} · projekt nr {doc.id}
          </p>
        </div>
        <div className="print:hidden">
          <StatusSelect id={doc.id} status={doc.status} />
        </div>
      </header>
      <ProjectNav id={doc.id} />
      {children}
    </>
  )
}
