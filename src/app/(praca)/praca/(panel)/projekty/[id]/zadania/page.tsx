import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { Tasks } from '@/components/projects/Tasks'
import { today } from '@/lib/production/days'
import { requireOwner } from '@/lib/production/session'
import { loadProject } from '@/lib/projects/store'

export const metadata: Metadata = { title: 'Zadania projektu' }

export default async function ProjectTasksPage({ params }: PageProps<'/praca/projekty/[id]/zadania'>) {
  await requireOwner()
  const project = await loadProject(Number((await params).id))
  if (!project) notFound()
  const done = project.tasks.filter((task) => task.done).length
  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-5 flex items-baseline justify-between gap-4">
        <h2 className="display-4">Zadania</h2>
        <p className="tabular text-sm text-ink-soft">
          Zrobione {done} z {project.tasks.length}
        </p>
      </div>
      <Tasks id={project.doc.id} tasks={project.tasks} today={today()} />
    </div>
  )
}
