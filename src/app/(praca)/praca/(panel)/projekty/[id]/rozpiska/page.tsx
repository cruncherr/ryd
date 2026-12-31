import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { PrintButton } from '@/components/office/PrintButton'
import { EmptyState } from '@/components/production/Work'
import { Elevation } from '@/components/projects/Elevation'
import { SheetDrawing } from '@/components/projects/SheetDrawing'
import { buttonClass } from '@/components/ui/Button'
import { plural } from '@/lib/production/format'
import { requireOwner } from '@/lib/production/session'
import { board } from '@/lib/projects/catalog'
import { buildReport, byMaterial, edgingText, hardwareRows } from '@/lib/projects/cutlist'
import { EDGE_ALLOWANCE, nestAll, worktopCount } from '@/lib/projects/quote'
import { loadProject } from '@/lib/projects/store'
import { WALL_LABELS, WALLS } from '@/lib/projects/types'

export const metadata: Metadata = { title: 'Rozpiska projektu' }

const decimal = (value: number) => String(Math.round(value * 100) / 100).replace('.', ',')
const TH = 'py-2 pr-3 font-medium'
const TD = 'py-2 pr-3'

export default async function ProjectReportPage({ params }: PageProps<'/praca/projekty/[id]/rozpiska'>) {
  await requireOwner()
  const project = await loadProject(Number((await params).id))
  if (!project) notFound()
  const { design, catalog, doc } = project
  if (design.cabinets.length === 0) return <EmptyState title="Projekt nie ma jeszcze szafek">Wstaw je na stronie „Projekt 3D”, a rozpiska powstanie sama.</EmptyState>
  const report = buildReport(design, catalog)
  const nestings = nestAll(report, catalog)
  const groups = byMaterial(report.parts, catalog)
  const pieces = report.parts.reduce((total, part) => total + part.quantity, 0)
  const sheets = nestings.reduce((total, item) => total + item.sheets.length, 0)
  const unplaced = nestings.flatMap((item) => item.unplaced)
  const count = report.boxes * report.copies
  const loose = (report.cabinets.length - report.boxes) * report.copies
  const top = board(catalog, design.materials.worktop, 'worktop')
  const tops = worktopCount(report, top, catalog)

  return (
    <div className="grid gap-12 *:min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="tabular text-lg">
          {report.copies > 1 && `Kompletów: ${report.copies}. Razem: `}
          {count} {plural(count, 'szafka', 'szafki', 'szafek')}{loose > 0 && `, ${loose} ${plural(loose, 'osobny element', 'osobne elementy', 'osobnych elementów')} (blendy, półki, fronty sprzętów)`}, {pieces} {plural(pieces, 'formatka', 'formatki', 'formatek')}, {sheets} {plural(sheets, 'arkusz', 'arkusze', 'arkuszy')}
        </p>
        <div className="flex flex-wrap gap-3 print:hidden">
          <a className={buttonClass({ variant: 'secondary' })} href={`/praca/projekty/${doc.id}/pliki/formatki`}>
            Lista formatek (Excel)
          </a>
          <a className={buttonClass({ variant: 'secondary' })} href={`/praca/projekty/${doc.id}/pliki/homag`}>
            Pliki Homag (ZIP)
          </a>
          <PrintButton />
        </div>
      </div>

      <p className="-mt-6 text-sm text-ink-soft print:hidden">Programy woodWOP nie były jeszcze sprawdzone na Twojej maszynie. Zanim coś wytniesz, otwórz je w woodWOP, włącz symulację i zrób próbę na odpadzie.</p>

      {(report.warnings.length > 0 || unplaced.length > 0) && (
        <section className="rounded-[var(--radius-field)] bg-notice px-5 py-4">
          <h2 className="font-medium">Do sprawdzenia przed cięciem</h2>
          <ul className="mt-2 list-disc pl-5 text-[0.9375rem]">
            {unplaced.map((item, index) => (
              <li key={`u${index}`}>
                {item.code} {item.name} ({item.length} × {item.width}) nie mieści się na arkuszu.
              </li>
            ))}
            {report.warnings.map(({ message }, index) => (
              <li key={index}>{message}</li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="display-4">Szafki</h2>
        {report.copies > 1 && <p className="mt-1 text-sm text-ink-soft">Lista jednego kompletu. Formatki, okucia i zakupy niżej są policzone na {report.copies}.</p>}
        <div className="mt-4 overflow-x-auto print:overflow-visible" role="region" aria-label="Lista szafek" tabIndex={0}>
          <table className="tabular w-full min-w-[36rem] text-sm print:min-w-0">
            <thead>
              <tr className="border-b border-ink text-left">
                <th className={TH}>Nr</th>
                <th className={TH}>Szafka</th>
                <th className={`${TH} text-right`}>Szer.</th>
                <th className={`${TH} text-right`}>Wys.</th>
                <th className={`${TH} text-right`}>Gł.</th>
                <th className={TH}>Miejsce</th>
              </tr>
            </thead>
            <tbody>
              {report.cabinets.map(({ number, cabinet }) => (
                <tr className="border-b border-line" key={cabinet.id}>
                  <td className={TD}>{number}</td>
                  <td className={TD}>{cabinet.name}</td>
                  <td className={`${TD} text-right`}>{cabinet.width}</td>
                  <td className={`${TD} text-right`}>{cabinet.height}</td>
                  <td className={`${TD} text-right`}>{cabinet.depth}</td>
                  <td className={TD}>
                    ściana {cabinet.wall}, {cabinet.offset} mm od lewej
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-6 grid gap-6 lg:grid-cols-2 print:grid-cols-2">
          {WALLS.filter((wall) => design.cabinets.some((cabinet) => cabinet.wall === wall)).map((wall) => (
            <figure className="break-inside-avoid" key={wall}>
              <Elevation catalog={catalog} design={design} wall={wall} />
              <figcaption className="text-center text-sm text-ink-soft">Ściana {WALL_LABELS[wall]}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section>
        <h2 className="display-4">Formatki</h2>
        <p className="mt-1 text-sm text-ink-soft">Wymiary w milimetrach. „Do cięcia” uwzględnia już grubość obrzeża.</p>
        {groups.map(({ material, parts, count: total, area }) => (
          <div className="mt-6" key={material.id}>
            <h3 className="font-medium">
              {material.name} <span className="tabular font-normal text-ink-soft">· {total} szt., {decimal(area)} m²{material.ordered && ', do zamówienia na wymiar'}</span>
            </h3>
            <div className="mt-2 overflow-x-auto print:overflow-visible" role="region" aria-label={`Formatki: ${material.name}`} tabIndex={0}>
              <table className="tabular w-full min-w-[44rem] text-sm print:min-w-0">
                <thead>
                  <tr className="border-b border-ink text-left">
                    <th className={TH}>Nr</th>
                    <th className={TH}>Element</th>
                    <th className={TH}>Szafka</th>
                    <th className={`${TH} text-right`}>Szt.</th>
                    <th className={`${TH} text-right`}>Do cięcia</th>
                    <th className={`${TH} text-right`}>Gotowy</th>
                    <th className={TH}>Okleina</th>
                  </tr>
                </thead>
                <tbody>
                  {parts.map((part) => (
                    <tr className="border-b border-line" key={part.code}>
                      <td className={TD}>{part.code}</td>
                      <td className={TD}>{part.name}</td>
                      <td className={TD}>{part.cabinet}</td>
                      <td className={`${TD} text-right`}>{part.quantity}</td>
                      <td className={`${TD} text-right font-medium whitespace-nowrap`}>
                        {decimal(part.cutLength)} × {decimal(part.cutWidth)}
                      </td>
                      <td className={`${TD} text-right whitespace-nowrap`}>
                        {decimal(part.length)} × {decimal(part.width)}
                      </td>
                      <td className={TD}>{edgingText(part)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </section>

      <section>
        <h2 className="display-4">Lista zakupów</h2>
        <ul className="tabular mt-4 grid gap-x-10 sm:grid-cols-2">
          {[
            ...nestings.map(({ material, sheets: list }) => [material.name, `${list.length} ark.`]),
            ...groups.filter(({ material }) => material.ordered).map(({ material, area }) => [`${material.name}, wymiary na liście wyżej`, `${decimal(area)} m²`]),
            ...(tops > 0 ? [[`${top.name}, długość ${top.sheetLength}`, `${tops} szt.`]] : []),
            ...report.worktops.map((item) => [`— z tego odcinek na ścianę ${item.wall}: ${item.length} × ${item.depth}`, `${report.copies} szt.`]),
            ...Object.entries(report.edges).map(([id, length]) => [catalog.edges.find((edge) => edge.id === id)?.name ?? 'Obrzeże', `${Math.ceil(length * EDGE_ALLOWANCE)} mb`]),
            ...hardwareRows(report.hardware).map((row) => [row.label, `${decimal(row.quantity)} ${row.unit}`]),
          ].map(([name, amount], index) => (
            <li className="flex justify-between gap-4 border-b border-line py-2 text-[0.9375rem]" key={index}>
              <span>{name}</span>
              <span className="shrink-0 font-medium">{amount}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-sm text-ink-soft">Obrzeża z zapasem 10%.</p>
      </section>

      <section>
        <h2 className="display-4">Rozkrój</h2>
        {nestings.map((item) => (
          <div className="mt-6" key={item.material.id}>
            <h3 className="font-medium">
              {item.material.name}{' '}
              <span className="tabular font-normal text-ink-soft">
                · {item.material.sheetLength} × {item.material.sheetWidth}, wykorzystanie {Math.round(item.yield * 100)}%
              </span>
            </h3>
            <div className="mt-3 grid gap-6 sm:grid-cols-2">
              {item.sheets.map((sheet, index) => (
                <SheetDrawing index={index + 1} key={index} material={item.material} sheet={sheet} />
              ))}
            </div>
          </div>
        ))}
      </section>
    </div>
  )
}
