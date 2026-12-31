/**
 * Harmonogram kampanii sklepu. Układa go ten, kto prowadzi sklep; właściciel może każdą odwołać albo zmienić w panelu
 * (Sklep → Kampanie). Nowe kampanie dopisujemy tutaj z nowym `key` — wdrożenie doda je do sklepu, a istniejących nie ruszy.
 *
 * Zasada: ta sama kategoria wraca do promocji najwcześniej po ponad 30 dniach zwykłej ceny. Dzięki temu
 * „najniższa cena z 30 dni przed obniżką” jest ceną regularną, a obniżka prawdziwa.
 */
export type SeedCampaign = {
  key: string
  name: string
  /** Dni według czasu w Polsce; kampania trwa od północy pierwszego do końca ostatniego dnia. */
  from: string
  to: string
  percent?: number
  minPrice?: number
  /** Puste — cały sklep. */
  categories?: string[]
  announcement: string
  homeTitle?: string
  homeText?: string
}

const SLEEP = ['lozka', 'materace']
const ACCENTS = ['fotele', 'pufy', 'lawki', 'poduszki', 'panele-scienne']
const DINING = ['krzesla', 'stoliki-i-stoly']
/** Materace w sklepie zaczynają się od 1200 zł, także w promocji. */
const MATTRESS_FLOOR = 1200

const day = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'long', timeZone: 'UTC' })
const until = (to: string) => `do ${day.format(new Date(`${to}T12:00:00Z`))}`

const sale = (input: Omit<SeedCampaign, 'announcement'> & { what: string }): SeedCampaign => {
  const { what, ...campaign } = input
  return { ...campaign, announcement: `${what} do −${campaign.percent}% ${until(campaign.to)} · Bezpłatne próbki tkanin · Płatność przy odbiorze` }
}

const sleep = (key: string, from: string, to: string, homeTitle: string) =>
  sale({ key, name: 'Łóżka i materace', from, to, percent: 10, minPrice: MATTRESS_FLOOR, categories: SLEEP, what: 'Łóżka i materace', homeTitle, homeText: `Łóżka i wybrane materace taniej ${until(to)}.` })
const accents = (key: string, from: string, to: string, homeTitle: string) =>
  sale({ key, name: 'Fotele, pufy i dodatki', from, to, percent: 12, categories: ACCENTS, what: 'Fotele, pufy i dodatki', homeTitle, homeText: `Fotele, pufy, ławki i poduszki taniej ${until(to)}.` })
const sofas = (key: string, from: string, to: string, homeTitle: string) =>
  sale({ key, name: 'Sofy', from, to, percent: 8, categories: ['sofy'], what: 'Sofy', homeTitle, homeText: `Sofy taniej ${until(to)}.` })
const dining = (key: string, from: string, to: string, homeTitle: string) =>
  sale({ key, name: 'Krzesła i stoły', from, to, percent: 10, categories: DINING, what: 'Krzesła i stoły', homeTitle, homeText: `Krzesła, hokery i stoły taniej ${until(to)}.` })
const corners = (key: string, from: string, to: string, homeTitle: string) =>
  sale({ key, name: 'Narożniki', from, to, percent: 8, categories: ['narozniki'], what: 'Narożniki', homeTitle, homeText: `Narożniki rozkładane taniej ${until(to)}.` })

const blackWeek = (key: string, name: string, categories: string[], minPrice?: number): SeedCampaign => ({
  key,
  name,
  from: '2027-11-22',
  to: '2027-11-29',
  percent: 12,
  ...(minPrice ? { minPrice } : {}),
  categories,
  announcement: 'Black Week do −12% do 29 listopada · Płatność przy odbiorze · Bezpłatne próbki tkanin',
  homeTitle: 'Black Week w całym *sklepie*',
  homeText: 'Jedyny taki tydzień w roku. Ceny wracają 30 listopada.',
})

export const CAMPAIGNS: SeedCampaign[] = [
  sleep('2027-01-sen', '2027-01-02', '2027-01-17', 'Dobry sen od *stycznia*'),
  accents('2027-01-dodatki', '2027-01-18', '2027-01-31', 'Mały mebel, duża *zmiana*'),
  sofas('2027-02-sofy', '2027-02-08', '2027-02-21', 'Sofa na *długie* wieczory'),
  dining('2027-03-jadalnia', '2027-03-01', '2027-03-14', 'Wygodniej przy *stole*'),
  corners('2027-03-narozniki', '2027-03-15', '2027-03-28', 'Narożnik dla całej *rodziny*'),
  sleep('2027-04-sen', '2027-04-05', '2027-04-18', 'Wiosna w *sypialni*'),
  accents('2027-04-dodatki', '2027-04-26', '2027-05-09', 'Fotel do *czytania*'),
  sofas('2027-05-sofy', '2027-05-17', '2027-05-30', 'Sofa do nowego *salonu*'),
  dining('2027-06-jadalnia', '2027-06-07', '2027-06-20', 'Krzesła na *co dzień*'),
  corners('2027-06-narozniki', '2027-06-28', '2027-07-11', 'Narożnik na *lato*'),
  sleep('2027-07-sen', '2027-07-19', '2027-08-01', 'Wysypiaj się *latem*'),
  accents('2027-08-dodatki', '2027-08-09', '2027-08-22', 'Kącik do *odpoczynku*'),
  sofas('2027-08-sofy', '2027-08-30', '2027-09-12', 'Jesień na nowej *sofie*'),
  dining('2027-09-jadalnia', '2027-09-13', '2027-09-26', 'Miejsce przy *stole*'),
  sleep('2027-09-sen', '2027-09-27', '2027-10-10', 'Ciepła *sypialnia*'),
  corners('2027-10-narozniki', '2027-10-11', '2027-10-20', 'Narożnik przed *zimą*'),
  {
    key: '2027-11-swieta',
    name: 'Zdążymy przed świętami',
    from: '2027-11-01',
    to: '2027-11-12',
    announcement: 'Zamów do 12 listopada, a mebel będzie u Ciebie przed świętami · Płatność przy odbiorze · Bezpłatne próbki tkanin',
  },
  // Dwie części, bo tylko materace mają dolną granicę ceny.
  blackWeek('2027-11-black-week', 'Black Week: meble', ['sofy', 'narozniki', 'lozka', ...ACCENTS, ...DINING]),
  blackWeek('2027-11-black-week-materace', 'Black Week: materace', ['materace'], MATTRESS_FLOOR),
  sleep('2027-12-sen', '2027-12-31', '2028-01-16', 'Dobry sen na *Nowy Rok*'),
]

const offset = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Warsaw', timeZoneName: 'longOffset' })

/** Godzina na zegarku w Polsce jako data ISO, z poprawką na czas letni. */
export function warsawTime(date: string, clock: string): string {
  const guess = new Date(`${date}T${clock}Z`)
  const hours = Number(/GMT([+-]\d+)/.exec(offset.formatToParts(guess).find((part) => part.type === 'timeZoneName')?.value ?? '')?.[1] ?? 1)
  return new Date(guess.getTime() - hours * 60 * 60 * 1000).toISOString()
}
