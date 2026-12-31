import { capability, inClaude } from './claude'
import { PlainError } from './storage'

type Downloads = { save: (file: { filename: string; data: Blob }) => Promise<unknown> }

/** Oddaje plik użytkownikowi. Odmowa w okienku Claude nie jest błędem. */
export async function download(filename: string, data: Blob): Promise<void> {
  if (!inClaude()) {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(data)
    link.download = filename
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
    return
  }
  const downloads = await capability<Downloads>('downloads')
  if (!downloads) throw new PlainError('W tym widoku nie da się pobrać pliku. Otwórz stronę w przeglądarce.')
  try {
    await downloads.save({ filename, data })
  } catch (error) {
    const { code } = error as { code?: string }
    if (code === 'declined') return
    throw new PlainError(code === 'host_unavailable' ? 'Ta aplikacja nie zapisuje plików. Otwórz stronę w przeglądarce albo na komputerze.' : 'Nie udało się pobrać pliku. Spróbuj ponownie.')
  }
}
