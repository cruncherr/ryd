/** Przykład działania rabatu na kolejne produkty — pod przełącznikiem w ustawieniach. */
export default function ExtraItemInfo() {
  return (
    <p style={{ margin: '0 0 1.5rem', maxWidth: '62ch', color: 'var(--theme-elevation-600)', lineHeight: 1.5 }}>
      Najdroższy produkt w koszyku klient kupuje w normalnej cenie, a każdy kolejny taniej. Przykład przy 10%: łóżko za 2290 zł bez zmian,
      materac za 990 zł kosztuje 891 zł, a ławka za 549 zł — 494,10 zł. Produkty w promocji nie dostają dodatkowego rabatu.
    </p>
  )
}
