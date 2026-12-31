import Link from 'next/link'

/** Na stronie logowania panelu: przypomnienie, że zwykłe wejście jest gdzie indziej (tam działa też kod z telefonu). */
export default function BeforeLogin() {
  return (
    <p style={{ marginBottom: 24 }}>
      Zaloguj się na stronie{' '}
      <Link href="/praca/logowanie" prefetch={false} style={{ textDecoration: 'underline' }}>
        logowania VELURO
      </Link>
      . Zobaczysz cały sklep w jednym miejscu, razem z tym panelem. Konto z kodem z telefonu loguje się tylko tam.
    </p>
  )
}
