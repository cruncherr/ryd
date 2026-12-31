import pdfMake from 'pdfmake/build/pdfmake'
import fonts from 'pdfmake/build/vfs_fonts'
import type { Content, TableCell } from 'pdfmake/interfaces'

/** Zamienia gotową stronę (nagłówki, tabele, listy, rysunki) na dokument PDF A4. Dzięki temu PDF zawsze mówi to samo, co ekran. */

const PAGE = 523
const DRAWN = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'opacity', 'fill-opacity', 'stroke-opacity', 'font-size', 'font-weight', 'text-anchor', 'dominant-baseline']

const brush = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
/** Kolory z arkusza stylów bywają w zapisie, którego PDF nie zna. */
function rgb(color: string): string {
  if (color === 'none' || color.startsWith('url')) return color
  brush.clearRect(0, 0, 1, 1)
  brush.fillStyle = color
  brush.fillRect(0, 0, 1, 1)
  const [r = 0, g = 0, b = 0, a = 255] = brush.getImageData(0, 0, 1, 1).data
  if (a === 0) return 'none'
  const over = (value: number) => Math.round((value * a) / 255 + 255 - a)
  return `#${[r, g, b].map((value) => over(value).toString(16).padStart(2, '0')).join('')}`
}

function drawing(source: SVGSVGElement, width: number): Content {
  const copy = source.cloneNode(true) as SVGSVGElement
  const from = [source, ...source.querySelectorAll<SVGElement>('*')]
  const to = [copy, ...copy.querySelectorAll<SVGElement>('*')]
  from.forEach((element, index) => {
    const style = getComputedStyle(element)
    const target = to[index]!
    target.removeAttribute('class')
    target.removeAttribute('style')
    if (element === source) return
    for (const name of DRAWN) {
      const value = style.getPropertyValue(name)
      if (value && value !== 'normal' && value !== 'auto') target.setAttribute(name, name === 'fill' || name === 'stroke' ? rgb(value) : value.replace('px', ''))
    }
  })
  const [, , w = 1, h = 1] = (source.getAttribute('viewBox') ?? '').split(/[\s,]+/).map(Number)
  const fitted = Math.min(width, (330 * w) / h)
  if (parseFloat(getComputedStyle(source).borderTopWidth) > 0) {
    // Obrys arkusza jest na stronie ramką elementu, a nie częścią rysunku.
    const frame = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
    for (const [name, value] of Object.entries({ x: 0, y: 0, width: w, height: h, fill: '#ebe6de', stroke: '#1c1a18', 'stroke-width': w / 400 })) frame.setAttribute(name, String(value))
    copy.prepend(frame)
  }
  copy.setAttribute('width', String(w))
  copy.setAttribute('height', String(h))
  copy.setAttribute('font-family', 'Roboto')
  return { svg: new XMLSerializer().serializeToString(copy), width: fitted, margin: [0, 6, 0, 6], alignment: 'center' }
}

const text = (element: Element): string => (element.textContent ?? '').replace(/[^\S\u00a0]+/g, ' ').trim()
const hidden = (element: Element): boolean => /(^|\s)print:hidden(\s|$)/.test(element.getAttribute('class') ?? '') || ['BUTTON', 'INPUT', 'SELECT', 'NAV'].includes(element.tagName)
const isBlock = (element: Element): boolean => !['SPAN', 'A', 'STRONG', 'B', 'EM', 'BR'].includes(element.tagName)

function table(source: HTMLTableElement): Content {
  const rows = [...source.rows].map((row) =>
    [...row.cells].map((cell): TableCell => ({ text: text(cell), bold: cell.tagName === 'TH', alignment: getComputedStyle(cell).textAlign === 'right' ? 'right' : 'left' })))
  const columns = Math.max(...rows.map((row) => row.length))
  const longest = Array.from({ length: columns }, (_, index) => Math.max(...rows.map((row) => String((row[index] as { text?: string } | undefined)?.text ?? '').length)))
  const wide = longest.indexOf(Math.max(...longest))
  return { table: { headerRows: 1, dontBreakRows: true, widths: longest.map((_, index) => (index === wide ? '*' : 'auto')), body: rows }, layout: 'lightHorizontalLines', fontSize: 8, margin: [0, 4, 0, 8] }
}

function item(source: Element): Content {
  const parts = [...source.children].filter((child) => !hidden(child))
  if (parts.length === 2 && getComputedStyle(source).display === 'flex') {
    return { columns: [{ text: text(parts[0]!), width: '*' }, { text: text(parts[1]!), width: 'auto', alignment: 'right' }], columnGap: 12, margin: [0, 2, 0, 2] }
  }
  return { text: text(source), margin: [0, 2, 0, 2] }
}

function convert(source: Element, width: number): Content[] {
  if (hidden(source)) return []
  if (source instanceof SVGSVGElement) return [drawing(source, width)]
  const name = source.tagName
  if (name === 'TABLE') return [table(source as HTMLTableElement)]
  if (name === 'UL' || name === 'OL') return [{ stack: [...source.children].filter((child) => !hidden(child)).map(item), margin: [0, 4, 0, 6] }]
  if (name === 'DL') {
    const label = [...source.querySelectorAll('dt')]
    const value = [...source.querySelectorAll('dd')]
    return [{ stack: label.map((dt, index): Content => ({ columns: [{ text: text(dt), width: '*' }, { text: text(value[index]!), width: 'auto', alignment: 'right' }], bold: index === label.length - 1, fontSize: index === label.length - 1 ? 12 : 9.5, margin: [width / 2, 2, 0, 2] })), unbreakable: true, margin: [0, 10, 0, 6] }]
  }
  if (/^H[1-4]$/.test(name)) return [{ text: text(source), fontSize: name === 'H1' ? 15 : name === 'H2' ? 13 : 10.5, bold: true, margin: [0, name === 'H3' ? 8 : 12, 0, 3], headlineLevel: 1 }]
  const children = [...source.children]
  // Rysunek i jego podpis zostają na jednej stronie.
  if (name === 'FIGURE') return [{ stack: children.flatMap((child) => convert(child, width)), unbreakable: true }]
  if (name === 'P' || name === 'FIGCAPTION' || !children.some(isBlock)) {
    const value = getComputedStyle(source).whiteSpace.startsWith('pre') ? (source.textContent ?? '').trim() : text(source)
    return value ? [{ text: value, margin: [0, 1, 0, 3], alignment: name === 'FIGCAPTION' ? 'center' : 'left' }] : []
  }
  return children.flatMap((child) => convert(child, width))
}

export async function elementToPdf(source: Element, heading: string[] = []): Promise<Blob> {
  const [title, ...rest] = heading
  const top: Content[] = title ? [{ text: title, fontSize: 15, bold: true }, ...rest.map((line): Content => ({ text: line, color: '#5c574f', margin: [0, 2, 0, 4] }))] : []
  const engine = pdfMake as unknown as { addVirtualFileSystem: (files: unknown) => void; createPdf: (definition: object) => { getBlob: () => Promise<Blob> } }
  engine.addVirtualFileSystem(fonts)
  return engine
    .createPdf({
      pageSize: 'A4',
      pageMargins: [36, 36, 36, 40],
      info: { title: title ?? 'Dokument' },
      defaultStyle: { font: 'Roboto', fontSize: 9.5, lineHeight: 1.15 },
      content: [...top, ...convert(source, PAGE)],
      footer: (page: number, pages: number) => ({ text: `${title ? `${title} · ` : ''}strona ${page} z ${pages}`, alignment: 'center', fontSize: 7.5, color: '#5c574f', margin: [36, 12, 36, 0] }),
      // Nagłówek nie zostaje sam na dole strony.
      pageBreakBefore: (node: { headlineLevel?: number }, nodes: { getFollowingNodesOnPage: () => unknown[] }) => node.headlineLevel === 1 && nodes.getFollowingNodesOnPage().length === 0,
    })
    .getBlob()
}
