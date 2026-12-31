import { toast } from 'sonner'

import { addSample } from '@/lib/actions'
import { useRouter } from '@/lib/nav'
import { useAction } from '@/ui/action'
import { Button } from '@/ui/Button'

/** Pusta lista: kuchnia pokazowa pozwala obejrzeć wszystko bez wpisywania danych. */
export function AddSample() {
  const { pending, run } = useAction()
  const router = useRouter()
  return (
    <div className="mt-5 text-center">
      <Button
        loading={pending}
        onClick={() => run(async () => {
          const result = await addSample()
          if (result.ok) {
            toast('To kuchnia pokazowa. Klient i ceny są zmyślone.')
            router.push(`/projekt/${result.id}`)
          }
          return result.ok ? { ok: true } : result
        })}
        variant="secondary"
      >
        Dodaj projekt pokazowy
      </Button>
    </div>
  )
}
