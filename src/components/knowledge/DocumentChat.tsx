import { useEffect, useRef, useState, type FormEvent } from 'react'
import { knowledgeApi, type Answer, type Citation, type Version } from '../../lib/knowledgeApi'
import { knowledgeError, type KnowledgeTranslator } from './KnowledgeStatus'
import type { TranslationKey } from '../../lib/i18n'

export function DocumentChat({ version, onCitation, t }: {
  version?: Version; onCitation: (citation: Citation) => void; t: KnowledgeTranslator
}) {
  const [question, setQuestion] = useState('')
  const [messages, setMessages] = useState<{ question: string; answer: Answer }[]>([])
  const [mode, setMode] = useState('extractive')
  const [error, setError] = useState<TranslationKey | null>(null)
  const [running, setRunning] = useState(false)
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])
  async function ask(event: FormEvent) {
    event.preventDefault()
    if (!question.trim() || request.current) return
    const controller = new AbortController()
    request.current = controller
    setRunning(true); setError(null)
    try {
      const answer = await knowledgeApi.ask(question, version?.document_id, version?.id, mode, controller.signal)
      if (!controller.signal.aborted) { setMessages(previous => [...previous, { question, answer }]); setQuestion('') }
    } catch (error) {
      if (!controller.signal.aborted) {
        setError(knowledgeError(error))
        setMessages([])
      }
    } finally {
      if (request.current === controller) { request.current = null; setRunning(false) }
    }
  }

  return <section className="knowledge-chat" aria-label={t(version ? 'Chat with PDF' : 'Knowledge chat')}>
    <div className="knowledge-chat-messages">
      {messages.map((message, index) => <article key={index} className="knowledge-card">
        <p className="knowledge-question">{message.question}</p>
        <p className="knowledge-answer">{message.answer.answer}</p>
        <small>{message.answer.answer_mode}</small>
        {message.answer.citations.map(citation => <button className="knowledge-citation" key={citation.chunk_id}
          type="button" onClick={() => onCitation(citation)}>
          <strong>{citation.reference && `[${citation.reference}] `}{citation.title} · v{citation.version}</strong>
          <span>{citation.source_locations[0] ? `${t('PDF page')} ${citation.source_locations[0].page}` : citation.chunk_id}</span>
          <span>{citation.quote}</span>
        </button>)}
      </article>)}
      {!messages.length && <p>{t(version ? 'Ask questions about this document revision.' : 'Ask questions about accessible documents.')}</p>}
    </div>
    {error && <p role="alert" className="knowledge-error">{t(error)}</p>}
    <form onSubmit={ask} className="knowledge-form">
      <label>{t('Answer model')}<select value={mode} onChange={event => setMode(event.target.value)}>
        <option value="extractive">{t('Extractive evidence')}</option><option value="slm">{t('Local SLM')}</option>
      </select></label>
      <textarea value={question} aria-label={t('Enter your question')} onChange={event => setQuestion(event.target.value)} maxLength={2000} rows={3}/>
      <button className="ocr-primary" type="submit" disabled={!question.trim() || running}>{t(running ? 'Retrieving evidence…' : 'Ask document')}</button>
    </form>
  </section>
}
