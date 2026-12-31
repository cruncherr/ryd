/** Sposoby pokazywania mebla. Osobny plik, żeby ekran nie czekał na bibliotekę 3D. */

/** Tekstura: zwykły widok. Szkielet: przezroczyste płyty. Okleina: kolory obrzeży. Nawierty: otwory. */
export type Look = 'solid' | 'xray' | 'edges' | 'drills'
/** Kolory jak w kontroli krawędzi: zielone cienkie, czerwone grube. */
export const EDGE_COLORS = { thin: '#1f8a4c', thick: '#c22f22' }
