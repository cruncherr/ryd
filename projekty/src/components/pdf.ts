import type { PDFDocumentProxy } from 'pdfjs-dist'

/** Strony PDF zamieniamy na obrazy w przeglądarce: plik architekta nie musi przechodzić przez serwer w całości. */

/** Dekodery skanów i proces czytnika leżą obok strony. */
const beside = (name: string): string => new URL(name, document.baseURI).toString()

class Decoders {
  async fetch({ filename }: { kind: string; filename: string }): Promise<Uint8Array> {
    const response = await fetch(beside(filename))
    if (!response.ok) throw new Error(`Brak pliku ${filename}`)
    return new Uint8Array(await response.arrayBuffer())
  }
}

export async function openPdf(file: File): Promise<PDFDocumentProxy> {
  const pdfjs = await import('pdfjs-dist')
  pdfjs.GlobalWorkerOptions.workerSrc = beside('pdf.worker.min.js')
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
