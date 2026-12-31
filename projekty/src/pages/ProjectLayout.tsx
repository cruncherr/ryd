import type { PageProps } from '@/lib/nav'
import Link from '@/lib/nav'
import { notFound } from '@/lib/nav'

import { ProjectNav } from '@/components/ProjectNav'
import { StatusSelect } from '@/components/Tasks'
import { clientAddress, clientName, loadProject } from '@/lib/store'

/** Nagłówek z klientem jest na każdej stronie projektu, także na wydrukach. */
export default async function ProjectLayout({ children, params }: PageProps) {
  const project = await loadProject(Number((await params).id))
  if (!project) notFound()
  const { doc } = project
  return (
    <>
      <header className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <Link className="inline-flex min-h-9 items-center text-sm text-ink-soft underline underline-offset-4 print:hidden" href="/">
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
