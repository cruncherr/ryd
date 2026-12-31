import type { PageProps } from '@/lib/nav'
import { notFound } from '@/lib/nav'

import { Tasks } from '@/components/Tasks'
import { today } from '@/lib/dates'
import { loadProject } from '@/lib/store'


export default async function ProjectTasksPage({ params }: PageProps) {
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
