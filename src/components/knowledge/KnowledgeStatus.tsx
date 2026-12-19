import { type TranslationKey } from '../../lib/i18n'
import { KnowledgeApiError } from '../../lib/knowledgeApi'

export type KnowledgeTranslator = (key: TranslationKey) => string

export function knowledgeError(error: unknown): TranslationKey {
  if (error instanceof KnowledgeApiError) {
    if (error.status === 401) return 'Sign in again to run OCR.'
    if (error.status === 403 || error.status === 404) return 'Document access denied or unavailable.'
    if (error.status === 409) return 'The document changed. Reload and try again.'
  }
  return 'Unable to complete the request. Try again.'
}
