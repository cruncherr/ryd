'use client'

import { Trash2 } from 'lucide-react'
import { useState } from 'react'

import { useAction } from '@/components/production/Work'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/cn'
import { addTask, removeTask, setStatus, updateTask } from '@/lib/projects/actions'
import { PROJECT_STATUSES, type ProjectTask } from '@/lib/projects/types'

export function StatusSelect({ id, status }: { id: number; status: string }) {
  const { pending, run } = useAction()
  return (
    <label className="flex items-center gap-3">
      <span className="text-sm text-ink-soft">Etap</span>
      <select className="select-arrow field-input min-h-11 w-auto py-2 pr-9" disabled={pending} onChange={(event) => run(() => setStatus(id, event.target.value))} value={status}>
        {PROJECT_STATUSES.map(({ value, label }) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </label>
  )
}

function TaskRow({ id, task, late }: { id: number; task: ProjectTask; late: boolean }) {
  const { pending, run } = useAction()
  return (
    <li className={cn('flex flex-wrap items-center gap-x-4 gap-y-1 py-2 transition-opacity', pending && 'opacity-60')}>
      <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3">
        <input checked={task.done} className="size-5 shrink-0 accent-brand" disabled={pending} onChange={(event) => run(() => updateTask(id, task.id, { done: event.target.checked }))} type="checkbox" />
        <span className={cn('min-w-0', task.done && 'text-ink-soft line-through')}>{task.title}</span>
      </label>
      <div className="flex items-center gap-1">
        {late && !task.done && <span className="text-sm font-medium text-danger">Po terminie</span>}
        <input
          aria-label={`Termin: ${task.title}`}
          className="field-input min-h-11 w-40 py-2 text-sm"
          disabled={pending}
          key={task.due}
          defaultValue={task.due ?? ''}
          onBlur={(event) => {
            const due = event.target.value || null
            if (due !== task.due) run(() => updateTask(id, task.id, { due }))
          }}
          type="date"
        />
        <button aria-label={`Usuń zadanie: ${task.title}`} className="icon-btn text-ink-soft" disabled={pending} onClick={() => run(() => removeTask(id, task.id))} type="button">
          <Trash2 aria-hidden="true" size={18} strokeWidth={1.6} />
        </button>
      </div>
    </li>
  )
}

export function Tasks({ id, tasks, today }: { id: number; tasks: ProjectTask[]; today: string }) {
  const { pending, run } = useAction()
  const [title, setTitle] = useState('')
  const [due, setDue] = useState('')
  return (
    <>
      <ul className="divide-y divide-line border-y border-line">
        {tasks.map((task) => (
          <TaskRow id={id} key={task.id} late={task.due !== null && task.due < today} task={task} />
        ))}
      </ul>
      <form
        className="mt-6 grid gap-4 sm:grid-cols-[1fr_11rem_auto] sm:items-end"
        onSubmit={(event) => {
          event.preventDefault()
          run(
            () => addTask(id, title, due || null),
            () => {
              setTitle('')
              setDue('')
            },
          )
        }}
      >
        <label>
          <span className="field-label">Nowe zadanie</span>
          <input className="field-input" maxLength={200} onChange={(event) => setTitle(event.target.value)} placeholder="np. zamówić zlew" required value={title} />
        </label>
        <label>
          <span className="field-label">Termin</span>
          <input className="field-input" onChange={(event) => setDue(event.target.value)} type="date" value={due} />
        </label>
        <Button className="h-13" loading={pending} type="submit" variant="secondary">
          Dodaj
        </Button>
      </form>
    </>
  )
}
