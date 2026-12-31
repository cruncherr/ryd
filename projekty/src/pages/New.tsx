import { ClientForm } from '@/components/ClientForm'
import Link from '@/lib/nav'


export default async function NewProjectPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="display-3">Nowy projekt</h1>
      <p className="mt-2 mb-7 text-ink-soft">Projekt będzie podpisany tymi danymi. W następnym kroku dodasz zdjęcie albo rysunek. Znasz tylko wymiary? <Link className="underline underline-offset-4" href="/kreator">Zacznij od kreatora kuchni</Link>.</p>
      <ClientForm />
    </div>
  )
}
