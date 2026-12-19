import { useEffect, useState } from 'react'
import { knowledgeApi, KnowledgeApiError, type Identity } from '../../lib/knowledgeApi'

export function useKnowledgeIdentity() {
  const [identity, setIdentity] = useState<Identity | null>(null)
  const [error, setError] = useState<'denied' | 'unavailable' | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    void knowledgeApi.identity(controller.signal).then(result => {
      if (!controller.signal.aborted) setIdentity(result)
    }).catch(error => {
      if (!controller.signal.aborted) setError(error instanceof KnowledgeApiError && error.status === 403 ? 'denied' : 'unavailable')
    })
    return () => controller.abort()
  }, [])
  return { identity, error }
}
