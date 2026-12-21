import { type TranslationKey } from '../../lib/i18n'
import { KnowledgeApiError } from '../../lib/knowledgeApi'

export type KnowledgeTranslator = (key: TranslationKey) => string

export function knowledgeError(error: unknown): TranslationKey {
  if (error instanceof KnowledgeApiError) {
    if (error.status === 503 && error.detail === 'OpenAI API is not configured') return 'OpenAI API is not configured'
    if (error.status === 503 && error.detail === 'Local SLM is not configured') return 'Local SLM is not configured'
    if (error.status === 503 && error.detail === 'Answer model unavailable') return 'Answer model unavailable'
    if (error.status === 401) return 'Your session has expired. Sign in again.'
    if (error.status === 403 || error.status === 404) return 'Document access denied or unavailable.'
    if (error.status === 409) return 'The document changed. Reload and try again.'
  }
  return 'Unable to complete the request. Try again.'
}
