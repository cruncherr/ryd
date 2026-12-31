import { useAction } from '@/ui/action'
import { Button, buttonClass } from '@/ui/Button'
import { download } from '@/lib/download'
import { PlainError } from '@/lib/storage'

const save = (work: () => Promise<void>) => async () => {
  try {
    await work()
    return { ok: true as const }
  } catch (error) {
    if (!(error instanceof PlainError)) console.error(error)
    return { ok: false as const, message: error instanceof PlainError ? error.message : 'Nie udało się przygotować pliku.' }
  }
}

/** Zapisuje treść elementu `#dokument` jako PDF. */
export function PdfButton({ filename, heading }: { filename: string; heading?: string[] }) {
  const { pending, run } = useAction()
  return (
    <Button
      loading={pending}
      onClick={() => run(save(async () => download(filename, await (await import('@/lib/pdf')).elementToPdf(document.getElementById('dokument')!, heading))))}
      variant="brand"
    >
      Pobierz PDF
    </Button>
  )
}

/** Plik z danymi, np. lista formatek albo paczka na maszynę. */
export function FileButton({ filename, make, children }: { filename: string; make: () => Blob; children: string }) {
  const { pending, run } = useAction()
  return (
    <button className={buttonClass({ variant: 'secondary' })} disabled={pending} onClick={() => run(save(() => download(filename, make())))} type="button">
      {children}
    </button>
  )
}
