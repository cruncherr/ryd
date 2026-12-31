import { ClientForm } from '@/components/ClientForm'


export default async function NewProjectPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="display-3">Nowy projekt</h1>
      <p className="mt-2 mb-7 text-ink-soft">Projekt będzie podpisany tymi danymi. W następnym kroku dodasz zdjęcie albo rysunek.</p>
      <ClientForm />
    </div>
  )
}
