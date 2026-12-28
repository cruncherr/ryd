import { LEGAL_SLUGS, REVIEW_RULES_HEADING } from '@/lib/constants'
import { headingId } from '@/lib/richtext/headings'

/** Odnośnik do zasad wystawiania opinii w regulaminie. */
export const REVIEW_RULES_URL = `/${LEGAL_SLUGS.terms}#${headingId(REVIEW_RULES_HEADING)}`
