import { DocumentChat } from './DocumentChat'
import { useKnowledgeIdentity } from './useKnowledgeIdentity'
import type { DocumentSelection } from './DocumentDetails'
import type { KnowledgeTranslator } from './KnowledgeStatus'

export function KnowledgeChatWorkspace({ t, onOpenDocument }: {
  t: KnowledgeTranslator; onOpenDocument: (selection: DocumentSelection) => void
}) {
  const { identity, error } = useKnowledgeIdentity()
  return <section className="knowledge-workspace">
    <div className="knowledge-heading"><h1>{t('Knowledge chat')}</h1></div>
    {error && <p role="alert">{t('Your account needs an organization membership.')}</p>}
    {identity && <DocumentChat t={t} onCitation={citation => onOpenDocument({
      documentId: citation.document_id, versionId: citation.version_id ?? undefined,
      location: citation.source_locations[0],
    })}/>}
  </section>
}
