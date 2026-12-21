import { useEffect, useRef, useState, type FormEvent } from 'react'
import { knowledgeApi, KnowledgeApiError, type Answer, type Citation, type Version } from '../../lib/knowledgeApi'
import { knowledgeError, type KnowledgeTranslator } from './KnowledgeStatus'
import type { TranslationKey } from '../../lib/i18n'
import { answerModeLabel, answerModes, requestMode, type AnswerMode } from '../../lib/chat'
import { CitedAnswer } from './CitedAnswer'

export function DocumentChat({ version, onCitation, t }: {
  version?: Version; onCitation: (citation: Citation, label: string) => void; t: KnowledgeTranslator
}) {
  const history = useRef<HTMLDivElement>(null)
  const [question, setQuestion] = useState('')
  const [messages, setMessages] = useState<{ question: string; answer: Answer }[]>([])
  const [mode, setMode] = useState<AnswerMode>('automatic')
  const [error, setError] = useState<TranslationKey | null>(null)
  const [running, setRunning] = useState(false)
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])
  useEffect(() => {
    if (history.current) history.current.scrollTop = history.current.scrollHeight
  }, [messages.length])

  async function ask(event: FormEvent) {
    event.preventDefault()
    if (!question.trim() || request.current) return
    const controller = new AbortController()
    request.current = controller
    setRunning(true); setError(null)
    try {
      const answer = await knowledgeApi.ask(question, version?.document_id, version?.id, requestMode(mode), controller.signal)
      if (!controller.signal.aborted) { setMessages(previous => [...previous, { question, answer }]); setQuestion('') }
    } catch (error) {
      if (!controller.signal.aborted) {
        setError(knowledgeError(error))
        if (error instanceof KnowledgeApiError && [401, 403, 404].includes(error.status)) {
          setMessages([])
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
        <p className="knowledge-answer"><CitedAnswer answer={message.answer} scoped={!!version} onCitation={onCitation} t={t}/></p>
        <small>{t(answerModeLabel(message.answer.answer_mode))}</small>
      </article>)}
      {!messages.length && <p>{t(version ? 'Ask questions about this document revision.' : 'Ask questions about accessible documents.')}</p>}
    </div>
    {error && <p role="alert" className="knowledge-error">{t(error)}</p>}
    <form onSubmit={ask} className="knowledge-form">
      <label>{t('Answer model')}<select value={mode} onChange={event => setMode(event.target.value as AnswerMode)}>
        {Object.entries(answerModes).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
      </select></label>
      <textarea value={question} aria-label={t('Enter your question')} onChange={event => setQuestion(event.target.value)} maxLength={2000} rows={3}/>
      <button className="ocr-primary" type="submit" disabled={!question.trim() || running}>{t(running ? 'Retrieving evidence…' : 'Ask document')}</button>
    </form>
  </section>
}
