import type { Metadata } from 'next'

import { ClientForm } from '@/components/projects/ClientForm'
import { requireOwner } from '@/lib/production/session'

export const metadata: Metadata = { title: 'Nowy projekt' }

export default async function NewProjectPage() {
  await requireOwner()
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="display-3">Nowy projekt</h1>
      <p className="mt-2 mb-7 text-ink-soft">Projekt będzie podpisany tymi danymi. W następnym kroku dodasz zdjęcie albo rysunek.</p>
      <ClientForm />
    </div>
  )
}
