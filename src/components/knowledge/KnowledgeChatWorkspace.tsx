import { useState } from 'react'
import { DocumentChat } from './DocumentChat'
import { useKnowledgeIdentity } from './useKnowledgeIdentity'
import { DocumentDetails, type DocumentSelection } from './DocumentDetails'
import type { KnowledgeTranslator } from './KnowledgeStatus'

export function KnowledgeChatWorkspace({ t }: { t: KnowledgeTranslator }) {
  const { identity, error } = useKnowledgeIdentity()
  const [source, setSource] = useState<DocumentSelection | null>(null)
  return <>
    <section className="knowledge-workspace" hidden={!!source}>
      <div className="knowledge-heading"><h1>{t('Knowledge chat')}</h1></div>
      {error && <p role="alert">{t('Your account needs an organization membership.')}</p>}
      {identity && <DocumentChat t={t} onCitation={citation => setSource({
        documentId: citation.document_id, versionId: citation.version_id ?? undefined,
        location: citation.source_locations[0], quote: citation.quote,
      })}/>}
    </section>
    {identity && source && <DocumentDetails selection={source} identity={identity} t={t}
      backLabel="Back to chat" onBack={() => setSource(null)}/>}
  </>
}
