import { useEffect, useRef, useState, type FormEvent } from 'react'
import { knowledgeApi, KnowledgeApiError, type Answer, type Citation, type Version } from '../../lib/knowledgeApi'
import { knowledgeError, type KnowledgeTranslator } from './KnowledgeStatus'
import type { TranslationKey } from '../../lib/i18n'

export function DocumentChat({ version, onCitation, t }: {
  version?: Version; onCitation: (citation: Citation, label: string) => void; t: KnowledgeTranslator
}) {
  const [active, setActive] = useState('')
  const history = useRef<HTMLDivElement>(null)
  const [question, setQuestion] = useState('')
  const [messages, setMessages] = useState<{ question: string; answer: Answer }[]>([])
  const [mode, setMode] = useState('extractive')
  const [error, setError] = useState<TranslationKey | null>(null)
  const [running, setRunning] = useState(false)
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])
  useEffect(() => {
    if (history.current) history.current.scrollTop = history.current.scrollHeight
  }, [messages.length])

  function citedAnswer(answer: Answer, messageIndex: number) {
    const used = new Set<number>()
    function link(citation: Citation, index: number, key: number) {
      used.add(index)
      const page = citation.source_locations[0]?.page
      const label = `[${index + 1}]`
      const id = `${messageIndex}:${index}`
      return <button key={key} type="button" className="studio-citation" aria-pressed={active === id}
        title={citation.quote} onClick={() => { setActive(id); onCitation(citation, label) }}>
        {label} · {page ? `${t('page')} ${page}` : t('Source')}
        {!version && ` · ${citation.title} · v${citation.version}`}
      </button>
    }
    const parts = answer.answer.split(/(\[[^[\]\n]+\])/g).map((part, key) => {
      if (key % 2 === 0) return part
      const reference = part.slice(1, -1)
      const index = answer.citations.findIndex(item => (item.reference || item.chunk_id) === reference)
      return index < 0 ? part : link(answer.citations[index], index, key)
    })
    answer.citations.forEach((citation, index) => {
      if (!used.has(index)) parts.push(link(citation, index, parts.length))
    })
    return parts
  }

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
        if (error instanceof KnowledgeApiError && [401, 403, 404].includes(error.status)) {
          setMessages([])
          setActive('')
        }
      }
    } finally {
      if (request.current === controller) { request.current = null; setRunning(false) }
    }
  }

  return <section className="knowledge-chat" aria-label={t(version ? 'Chat with PDF' : 'Knowledge chat')}>
    <div className="knowledge-chat-messages" ref={history}>
      {messages.map((message, index) => <article key={index} className="knowledge-card">
        <p className="knowledge-question">{message.question}</p>
        <p className="knowledge-answer">{citedAnswer(message.answer, index)}</p>
        <small>{t(message.answer.answer_mode === 'slm' ? 'Local SLM' : 'Extractive evidence')}</small>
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
