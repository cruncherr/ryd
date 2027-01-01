/** Wskazówki wspólne dla mebli z danych startowych: czyszczenie, użytkowanie, bezpieczeństwo. */
import { CARE_FABRIC } from './catalog'

/** Czyszczenie mebli tapicerowanych — dla każdej tkaniny, bez obietnic zależnych od konkretnego materiału. */
export const CARE_UPHOLSTERY = [
  'Raz w tygodniu odkurz tkaninę miękką końcówką odkurzacza.',
  'Świeżą plamę od razu osusz białą ściereczką lub ręcznikiem papierowym. Dociskaj, nie pocieraj.',
  'Potem przetrzyj to miejsce ściereczką zwilżoną letnią wodą z odrobiną szarego mydła i zostaw do wyschnięcia.',
  'Każdy środek czyszczący wypróbuj najpierw w niewidocznym miejscu.',
  'Nie używaj wybielaczy, rozpuszczalników ani myjek parowych i nie susz tkaniny suszarką.',
].join('\n')

const KEEP_AWAY = 'Postaw mebel co najmniej 50 cm od grzejnika i chroń tkaninę przed ostrym słońcem.'
const CHECK_LEGS = 'Po pierwszym miesiącu sprawdź, czy nóżki są dobrze dokręcone.'
const FIRST_WEEKS = 'Przez pierwsze tygodnie nowy mebel może lekko pachnieć, a siedzisko dopasowuje się do domowników. To normalne.'

export const USAGE_SLEEPER = [
  'Ustaw mebel na równej podłodze, tak żeby każda nóżka stała stabilnie.',
  'Przed rozłożeniem odsuń stolik i dywan. Ciągnij za uchwyt obiema rękami, równo i bez szarpania.',
  'Nie siadaj na bokach, zagłówkach ani oparciu i nie skacz po siedzisku.',
  'Do pojemnika wkładaj suchą pościel i co jakiś czas go wietrz.',
  KEEP_AWAY,
  FIRST_WEEKS,
  CHECK_LEGS,
].join('\n')

export const USAGE_BED = [
  'Ustaw łóżko na równej podłodze, tak żeby każda nóżka stała stabilnie.',
  'Rano odsłoń materac na kilkanaście minut, żeby odparował.',
  'Nie siadaj na zagłówku i nie przesuwaj łóżka, ciągnąc za zagłówek.',
  'Do pojemnika wkładaj suchą pościel i co jakiś czas go wietrz.',
  KEEP_AWAY,
  CHECK_LEGS,
].join('\n')

export const USAGE_SEAT = [
  'Ustaw mebel na równej podłodze. Pod nóżki przyklej filcowe podkładki, jeśli stoi na panelach lub parkiecie.',
  'Przenoś go we dwie osoby albo podnoś — nie przesuwaj po podłodze.',
  'Nie siadaj na bokach ani oparciu.',
  KEEP_AWAY,
  CHECK_LEGS,
].join('\n')

/** „Użytkowanie” dla przykładowych produktów z danych startowych, według kategorii. */
export const USAGE_BY_CATEGORY: Record<string, string> = {
  sofy: USAGE_SLEEPER,
  narozniki: USAGE_SLEEPER,
  lozka: USAGE_BED,
  fotele: USAGE_SEAT,
  krzesla: USAGE_SEAT,
  pufy: USAGE_SEAT,
  lawki: USAGE_SEAT,
  materace: 'Połóż materac na stelażu z listwami albo na równej, przewiewnej podstawie.\nPo rozpakowaniu daj mu dobę, żeby wrócił do pełnej grubości.\nPrzy każdej zmianie pościeli zostaw go na chwilę odkrytego.',
  'stoliki-i-stoly': `Ustaw mebel na równej podłodze.\nNie siadaj na blacie.\n${CHECK_LEGS}`,
  'panele-scienne': 'Przed montażem sprawdź, czy ściana jest sucha i równa.\nNie montuj paneli tuż przy grzejniku ani kominku.',
  poduszki: 'Strzep poduszkę raz na kilka dni, żeby wypełnienie się nie zbiło.\nChroń tkaninę przed ostrym słońcem.',
}

/** Teksty o czyszczeniu z wcześniejszej wersji — tylko takie podmieniamy na pełniejsze. */
export const SHIPPED_CARE = new Set([CARE_FABRIC])

export const SAFETY_SLEEPER = [
  'Podczas rozkładania i zamykania pojemnika uważaj na palce i nie pozwalaj dzieciom bawić się mechanizmem.',
  'Nie zbliżaj do mebla otwartego ognia ani żarzących się papierosów.',
].join('\n')
export const SAFETY_BED = [
  'Przy otwieraniu i zamykaniu pojemnika trzymaj ręce z dala od podnośników i nie pozwalaj dzieciom bawić się mechanizmem.',
  'Nie zbliżaj do mebla otwartego ognia ani żarzących się papierosów.',
].join('\n')

export const SAFETY_SEAT = [
  'Nie stawaj na meblu i nie bujaj się na tylnych nogach.',
  'Nie zbliżaj do mebla otwartego ognia ani żarzących się papierosów.',
].join('\n')
