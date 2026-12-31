import type { PDFDocumentProxy } from 'pdfjs-dist'

/** Strony PDF zamieniamy na obrazy w przeglądarce: plik architekta nie musi przechodzić przez serwer w całości. */

/** Skany bywają zapisane w tych dwóch formatach; dekoder dociągamy tylko wtedy. */
const DECODERS: Record<string, () => URL> = {
  'jbig2.wasm': () => new URL('pdfjs-dist/wasm/jbig2.wasm', import.meta.url),
  'openjpeg.wasm': () => new URL('pdfjs-dist/wasm/openjpeg.wasm', import.meta.url),
}

class Decoders {
  async fetch({ filename }: { kind: string; filename: string }): Promise<Uint8Array> {
    const decoder = DECODERS[filename]
    if (!decoder) throw new Error(`Brak pliku ${filename}`)
    const response = await fetch(decoder())
    if (!response.ok) throw new Error(`Brak pliku ${filename}`)
    return new Uint8Array(await response.arrayBuffer())
  }
}

export async function openPdf(file: File): Promise<PDFDocumentProxy> {
  const pdfjs = await import('pdfjs-dist')
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()
  return pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), BinaryDataFactory: Decoders, useWorkerFetch: false }).promise
}

export async function renderPage(pdf: PDFDocumentProxy, number: number, side: number): Promise<HTMLCanvasElement> {
  const page = await pdf.getPage(number)
  const natural = page.getViewport({ scale: 1 })
  const viewport = page.getViewport({ scale: side / Math.max(natural.width, natural.height) })
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(viewport.width)
  canvas.height = Math.round(viewport.height)
  await page.render({ canvas, viewport, background: '#ffffff' }).promise
  page.cleanup()
  return canvas
}
