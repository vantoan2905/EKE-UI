import { useEffect, useState } from 'react'
import { knowledgeApi, KnowledgeApiError, type Identity } from '../../lib/knowledgeApi'

export function useKnowledgeIdentity(accountId?: string | null) {
  const [identity, setIdentity] = useState<Identity | null>(null)
  const [error, setError] = useState<'denied' | 'unavailable' | null>(null)
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    setIdentity(null)
    setError(null)
    if (accountId === null) return
    const controller = new AbortController()
    void knowledgeApi.identity(controller.signal).then(result => {
      if (!controller.signal.aborted) setIdentity(result)
    }).catch(error => {
      if (!controller.signal.aborted) setError(error instanceof KnowledgeApiError && error.status === 403 ? 'denied' : 'unavailable')
    })
    return () => controller.abort()
  }, [accountId, revision])
  return { identity, error, refresh: () => setRevision(value => value + 1) }
}
