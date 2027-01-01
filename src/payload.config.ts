import { postgresAdapter } from '@payloadcms/db-postgres'
import { nodemailerAdapter } from '@payloadcms/email-nodemailer'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { vercelBlobStorage } from '@payloadcms/storage-vercel-blob'
import { en } from '@payloadcms/translations/languages/en'
import { pl } from '@payloadcms/translations/languages/pl'
import path from 'path'
import { buildConfig } from 'payload'
import sharp from 'sharp'
import { fileURLToPath } from 'url'

import { Absences } from './collections/Absences'
import { Articles } from './collections/Articles'
import { AuditLog } from './collections/AuditLog'
import { Campaigns } from './collections/Campaigns'
import { Categories } from './collections/Categories'
import { Counters } from './collections/Counters'
import { DiscountCodes } from './collections/DiscountCodes'
import { Employees } from './collections/Employees'
import { Fabrics } from './collections/Fabrics'
import { InvoiceFiles } from './collections/InvoiceFiles'
import { Invoices } from './collections/Invoices'
import { Media } from './collections/Media'
import { Messages } from './collections/Messages'
import { Orders } from './collections/Orders'
import { Pages } from './collections/Pages'
import { Payouts } from './collections/Payouts'
import { PlanSteps } from './collections/PlanSteps'
import { Products } from './collections/Products'
import { Proposals } from './collections/Proposals'
import { Reports } from './collections/Reports'
import { Reviews } from './collections/Reviews'
import { ShippingMethods } from './collections/ShippingMethods'
import { Visits } from './collections/Visits'
import { Users } from './collections/Users'
import { Withdrawals } from './collections/Withdrawals'
import { WorkDays } from './collections/WorkDays'
import { WorkshopCards } from './collections/WorkshopCards'
import { WorkshopFiles } from './collections/WorkshopFiles'
import { isShopUser } from './access'
import { withAudit, withGlobalAudit } from './hooks/audit'
import { Homepage } from './globals/Homepage'
import { Mailbox } from './globals/Mailbox'
import { Production } from './globals/Production'
import { Settings } from './globals/Settings'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

// Hosting (np. Vercel z bazą Neon) podaje adres bazy pod różnymi nazwami — przyjmujemy każdą z nich.
const databaseUrl =
  process.env.DATABASE_URI || process.env.DATABASE_URL || process.env.POSTGRES_URL || ''

// Na Vercelu przy większym ruchu działa naraz wiele kopii sklepu i każda ma własne połączenia z bazą. Przy domyślnych 10
// na kopię małej bazie brakowało pamięci i zapytania kończyły się błędem. Mniej niż 6 to za mało:
// Payload trzyma jedno na stałe, a przy niektórych zapisach potrzebuje dwóch naraz.
const poolMax = Number(process.env.DATABASE_POOL_MAX) || (process.env.VERCEL ? 6 : 10)

const smtpConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_FROM)
const smtpPort = Number(process.env.SMTP_PORT || 587)

export default buildConfig({
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: path.resolve(dirname),
    },
    meta: {
      titleSuffix: ' · Panel sklepu',
    },
    dateFormat: 'd MMM yyyy, HH:mm',
    // Wbudowany awatar zamiast Gravatara — panel nie wysyła adresu e-mail administratora na zewnątrz.
    avatar: 'default',
    components: {
      graphics: {
        Logo: '@/components/admin/Logo',
        Icon: '@/components/admin/Icon',
      },
      beforeDashboard: ['@/components/admin/BeforeDashboard'],
      beforeLogin: ['@/components/admin/BeforeLogin'],
    },
  },
  collections: withAudit([
    Products, Fabrics, Categories, Campaigns, DiscountCodes, ShippingMethods, Orders, Withdrawals, Reviews, Messages,
    Pages, Articles, Media, WorkDays, WorkshopCards, WorkshopFiles, Employees, Absences, PlanSteps, Payouts, Invoices, InvoiceFiles, Reports,
    Users, Proposals, AuditLog, Visits, Counters,
  ]),
  globals: [...withGlobalAudit([Homepage, Production, Settings]), Mailbox],
  editor: lexicalEditor(),
  secret: process.env.PAYLOAD_SECRET || '',
  db: postgresAdapter({
    pool: {
      connectionString: databaseUrl,
      max: poolMax,
      // Lepszy czytelny błąd po 20 sekundach niż strona, która czeka bez końca.
      connectionTimeoutMillis: 20_000,
    },
    migrationDir: path.resolve(dirname, 'migrations'),
    // Tabele tworzą się „same” wyłącznie podczas pracy nad sklepem na własnym komputerze (pnpm dev).
    // Na serwerze strukturę bazy zmieniają tylko migracje — skrypty wdrożeniowe nigdy jej nie ruszają,
    // dzięki czemu kolejne wdrożenia nie zatrzymują się na pytaniu o potwierdzenie.
    push: process.env.NODE_ENV === 'development',
  }),
  i18n: {
    fallbackLanguage: 'pl',
    supportedLanguages: { pl, en },
  },
  // Skrzynka z ustawień hostingu (zmienne SMTP_*). Bez niej sklep używa tej, którą szef wpisał w panelu (src/lib/email/mailbox.ts).
  email: smtpConfigured
    ? nodemailerAdapter({
        defaultFromAddress: process.env.SMTP_FROM || '',
        defaultFromName: process.env.SMTP_FROM_NAME || 'VELURO',
        // Sklep nie sprawdza połączenia z pocztą przy każdym starcie serwera — kłopoty skrzynki
        // nie mogą spowalniać ani zatrzymywać witryny. Wynik każdej wysyłki widać przy zamówieniu.
        skipVerify: true,
        transportOptions: {
          host: process.env.SMTP_HOST,
          port: smtpPort,
          secure: smtpPort === 465,
          // Gdy serwer poczty nie odpowiada, wysyłka ma szybko zakończyć się błędem (można ją ponowić z panelu).
          connectionTimeout: 10_000,
          greetingTimeout: 10_000,
          socketTimeout: 20_000,
          auth:
            process.env.SMTP_USER && process.env.SMTP_PASS
              ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
              : undefined,
        },
      })
    : undefined,
  sharp,
  upload: {
    limits: {
      fileSize: 25 * 1024 * 1024,
    },
  },
  plugins: [
    // Na hostingu Vercel zdjęcia trafiają do magazynu Blob (token ustawia się sam po jego podłączeniu).
    // Lokalnie, bez tokenu, pliki zapisują się w katalogu /media.
    vercelBlobStorage({
      collections: {
        // Zdjęcia są publiczne, więc sklep podaje ich bezpośredni adres w magazynie (szybciej i taniej).
        media: { disablePayloadAccessControl: true },
      },
      token: process.env.BLOB_READ_WRITE_TOKEN,
      clientUploads: { access: ({ req }) => isShopUser(req) },
      alwaysInsertFields: true,
    }),
    // Rysunki warsztatowe i pliki faktur nie są publiczne: panel sprawdza uprawnienia przy każdym otwarciu,
    // a losowa końcówka nazwy sprawia, że adresu w magazynie nie da się zgadnąć.
    vercelBlobStorage({
      collections: { 'workshop-files': true, 'invoice-files': true },
      token: process.env.BLOB_READ_WRITE_TOKEN,
      addRandomSuffix: true,
      clientUploads: { access: ({ req }) => isShopUser(req) },
      alwaysInsertFields: true,
    }),
  ],
  graphQL: {
    disable: true,
  },
  telemetry: false,
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
})
