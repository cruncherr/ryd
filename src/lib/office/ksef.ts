import type { InvoiceDocument } from './invoices'

/**
 * Plik faktury w urzędowym wzorze FA(3), do wczytania w Aplikacji Podatnika KSeF (Faktury → Wczytaj fakturę).
 * Kolejność pól jest częścią wzoru. Sprawdzone schematem schemat_FA(3)_v1-0E.xsd.
 */
const escape = (value: string) => value.replace(/[<>&'"]/g, (char) => `&#${char.charCodeAt(0)};`).replace(/\s+/g, ' ').trim()
const money = (value: number) => value.toFixed(2)

type Child = string | null | false
const tag = (name: string, ...children: Child[]) => `<${name}>${children.filter(Boolean).join('')}</${name}>`
const text = (name: string, value: string | number, max = 256) => `<${name}>${escape(String(value)).slice(0, max)}</${name}>`

const address = (first: string, second?: string) => tag('Adres', text('KodKraju', 'PL'), text('AdresL1', first, 512), second ? text('AdresL2', second, 512) : null)

export function ksefXml(invoice: InvoiceDocument, createdAt: Date = new Date()): string {
  const { seller, buyer, rate } = invoice
  const body = [
    `<Naglowek><KodFormularza kodSystemowy="FA (3)" wersjaSchemy="1-0E">FA</KodFormularza><WariantFormularza>3</WariantFormularza>${text('DataWytworzeniaFa', `${createdAt.toISOString().slice(0, 19)}Z`)}${text('SystemInfo', 'Sklep VELURO')}</Naglowek>`,
    tag('Podmiot1', tag('DaneIdentyfikacyjne', text('NIP', seller.nip), text('Nazwa', seller.name, 512)), address(seller.street, seller.city)),
    // 2 = nie: nabywca nie jest jednostką samorządu ani członkiem grupy VAT.
    tag('Podmiot2', tag('DaneIdentyfikacyjne', buyer.nip ? text('NIP', buyer.nip) : text('BrakID', 1), text('Nazwa', buyer.name, 512)), address(buyer.address[0] ?? '', buyer.address[1]), text('JST', 2), text('GV', 2)),
    tag(
      'Fa',
      text('KodWaluty', 'PLN'),
      text('P_1', invoice.issueDate),
      text('P_2', invoice.number),
      invoice.saleDate !== invoice.issueDate && text('P_6', invoice.saleDate),
      rate === 'zw' ? text('P_13_7', money(invoice.gross)) : text('P_13_1', money(invoice.net)) + text('P_14_1', money(invoice.vat)),
      text('P_15', money(invoice.gross)),
      tag(
        'Adnotacje',
        text('P_16', 2),
        text('P_17', 2),
        text('P_18', 2),
        text('P_18A', 2),
        tag('Zwolnienie', rate === 'zw' ? text('P_19', 1) + text('P_19A', invoice.exemption ?? '') : text('P_19N', 1)),
        tag('NoweSrodkiTransportu', text('P_22N', 1)),
        text('P_23', 2),
        tag('PMarzy', text('P_PMarzyN', 1)),
      ),
      text('RodzajFaktury', 'VAT'),
      ...invoice.lines.map((line, index) =>
        tag(
          'FaWiersz',
          text('NrWierszaFa', index + 1),
          text('P_7', line.name, 512),
          text('P_8A', 'szt.'),
          text('P_8B', line.quantity),
          text('P_9B', money(line.unitGross)),
          line.discount > 0 && text('P_10', money(line.discount)),
          text('P_11A', money(line.gross)),
          text('P_12', rate),
        ),
      ),
      tag(
        'Platnosc',
        invoice.payment.paid && text('Zaplacono', 1) + text('DataZaplaty', invoice.saleDate),
        invoice.payment.dueDate && tag('TerminPlatnosci', text('Termin', invoice.payment.dueDate)),
        invoice.payment.method === 'transfer' && text('FormaPlatnosci', 6),
        invoice.payment.account && tag('RachunekBankowy', text('NrRB', invoice.payment.account)),
      ),
      tag('WarunkiTransakcji', tag('Zamowienia', text('NrZamowienia', invoice.orderNumber))),
    ),
  ]
  return `<?xml version="1.0" encoding="UTF-8"?>\n<Faktura xmlns="http://crd.gov.pl/wzor/2025/06/25/13775/">${body.join('')}</Faktura>\n`
}
