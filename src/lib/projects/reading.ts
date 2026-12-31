import { generateText, Output, type LanguageModel } from 'ai'

import type { Mark } from './marks'
import { instructions, question } from './prompt'
import { answerSchema, cleanAnswer, type Proposal } from './proposal'

/** Odczyt zdjęcia pomieszczenia lub odręcznego rysunku przez model językowy. Wynik to tylko propozycja. */

export async function readImage(model: LanguageModel, image: Uint8Array, marks: Mark[], abortSignal?: AbortSignal): Promise<Proposal> {
  const { output } = await generateText({
    model,
    output: Output.object({ schema: answerSchema }),
    instructions,
    messages: [{ role: 'user', content: [{ type: 'text', text: question(marks) }, { type: 'file', mediaType: 'image/jpeg', data: image }] }],
    maxRetries: 1,
    abortSignal,
  })
  return cleanAnswer(output)
}
