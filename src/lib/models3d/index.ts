import list from './list.json'

export type ModelGroup = 'sofa' | 'naroznik' | 'lozko' | 'fotel' | 'krzeslo'
type Range = [number, number]
type Point = [number, number, number]

/** Model 3D mebla: pliki GLB z `public/modele`, wymiary i opis materiałów. Listę tworzy `tools/meble3d/eksport.py`. */
export type Model3D = {
  group: ModelGroup
  /** Ustawienia mebla, np. złożony i rozłożony. Pierwsze jest podstawowe. */
  states: Array<{ file: string; label: string }>
  /** Szerokość, głębokość i wysokość modelu w centymetrach. */
  size: Point
  /** Narożniki bryły podstawowej w metrach: x szerokość, y głębokość (przód ujemny), z wysokość. */
  box: [Point, Point]
  /** Przedział każdej osi, który się rozciąga. Boki, oparcie i nogi zachowują kształt. */
  stretch: [Range, Range, Range]
  /** Z której strony widać mebel najlepiej, w stopniach. */
  azimuth: number
  materials: Record<string, { kind: string; color: string }>
}

export type Size3D = { width: number; depth: number; height: number }

const MODELS = list as unknown as Record<string, Model3D>

export const model3dOf = (slug: string): Model3D | null => MODELS[slug] ?? null

/** Meble z podglądem 3D na stronie produktu. Nowe modele klient ogląda na zdjęciach; w panelu (/praca/wymiary) szef ma wszystkie. */
const PUBLIC_MODELS = ['naroznik-auris-max', 'naroznik-velaro-grand', 'naroznik-torino-max', 'naroznik-modena-lux']
export const publicModel3dOf = (slug: string): Model3D | null => (PUBLIC_MODELS.includes(slug) ? model3dOf(slug) : null)
export const modelSlugs = (): string[] => Object.keys(MODELS)

type Measured = { width?: number | null; depth?: number | null; height?: number | null }

/** Wymiary do modelu: te z produktu, a gdy ich brakuje, wielkość odtworzona ze zdjęć. */
export function modelSize(model: Model3D, dimensions: Measured | null | undefined): Size3D {
  const [width, depth, height] = model.size
  return { width: dimensions?.width || width, depth: dimensions?.depth || depth, height: dimensions?.height || height }
}

/**
 * Zmiana wymiaru jednej osi bez zniekształcania boków: środek `[a, b]` się rozciąga, reszta tylko się przesuwa.
 * Gdy nowy wymiar jest mniejszy niż same sztywne części, cała oś kurczy się równo.
 */
export function axisMap([lo, hi]: Range, [a, b]: Range, target: number): { at: (value: number) => number; slope: (value: number) => number } {
  const length = hi - lo
  const rigid = length - (b - a)
  if (target <= rigid + (b - a) * 0.25) {
    const scale = target / length
    return { at: (value) => lo + (value - lo) * scale, slope: () => scale }
  }
  const scale = (target - rigid) / (b - a)
  return {
    at: (value) => (value <= a ? value : value >= b ? value + (b - a) * (scale - 1) : a + (value - a) * scale),
    slope: (value) => (value > a && value < b ? scale : 1),
  }
}
