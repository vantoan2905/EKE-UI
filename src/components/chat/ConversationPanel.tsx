import { memo, type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowDownToLine, ArrowUpRight, Check, Copy, PencilLine, Sparkles } from 'lucide-react'
import { answerModeLabel, prompts, type AnswerMode, type Conversation, type Message } from '../../lib/chat'
import { LANGUAGES, translate, type Language, type TranslationKey } from '../../lib/i18n'
import type { Citation } from '../../lib/knowledgeApi'
import { CitedAnswer } from '../knowledge/CitedAnswer'
import { ChatComposer, type ComposerHandle } from './ChatComposer'

type Translator = (key: TranslationKey) => string
type Props = {
  conversation: Conversation
  user: string
  t: Translator
  language: Language
  composer: RefObject<ComposerHandle | null>
  initialDraft: string
  onSend: (value: string) => void
  mode: AnswerMode
  onModeChange: (mode: AnswerMode) => void
  disabled?: boolean
  onCitation: (citation: Citation) => void
}

function messageText(message: Message) {
  if (message.role === 'user' || !message.answer.citations.length) return message.content
  return [message.content, ...message.answer.citations.map(citation =>
    `[${citation.reference || citation.chunk_id}] ${citation.title} · v${citation.version}\n${citation.quote}`
  )].join('\n\n')
}

function download(chat: Conversation, user: string) {
  const text = chat.messages.map(message =>
    (message.role === 'user' ? user : 'EKE Assistant') + '\n' + messageText(message)).join('\n\n')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
  link.download = 'EKE-chat-' + chat.updatedAt + '.txt'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

const Answer = memo(function Answer({ message, t, onCitation }: {
  message: Extract<Message, { role: 'assistant' }>
  t: Translator
  onCitation: (citation: Citation) => void
}) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle')
  useEffect(() => {
    if (status === 'idle') return
    const timer = setTimeout(() => setStatus('idle'), 2400)
    return () => clearTimeout(timer)
  }, [status])
  async function copy() {
    try {
      await navigator.clipboard.writeText(messageText(message))
      setStatus('copied')
    } catch { setStatus('failed') }
  }
  return <article className="chat-answer" aria-label="EKE Assistant">
    <div className="chat-response"><CitedAnswer answer={message.answer} t={t} onCitation={onCitation}/></div>
    <footer>
      <span><Sparkles size={14}/>{t(answerModeLabel(message.answer.answer_mode))}</span>
      <button type="button" onClick={copy} aria-live="polite">
        {status === 'copied' ? <Check size={15}/> : <Copy size={15}/>}
        {t(status === 'copied' ? 'Copied' : 'Copy')}
      </button>
    </footer>
    {status === 'failed' && <p role="status">{t('Unable to copy. Please copy the text manually.')}</p>}
  </article>
})

export function ConversationPanel({ conversation, user, t, language, composer, initialDraft, onSend, mode, onModeChange, disabled, onCitation }: Props) {
  const transcript = useRef<HTMLDivElement>(null)
  const { messages, updatedAt, running, error } = conversation
  const date = new Date(updatedAt)
  const asked = new Set(messages.filter(m => m.role === 'user').map(m => m.content))
  const suggestions = prompts.filter(prompt =>
    !LANGUAGES.some(({ code }) => asked.has(translate(code, prompt)))
  ).slice(0, 3)

  useLayoutEffect(() => {
    if (transcript.current) transcript.current.scrollTop = 0
  }, [messages, running, error])

  return <section className="chat-panel" aria-label={t('Conversation messages')}>
    <header className="thread-header">
      <span className="thread-logo"><Sparkles size={23}/></span>
      <div className="thread-identity">
        <h1>{conversation.title}</h1>
        <time dateTime={date.toISOString()}>{date.toLocaleString(language, { dateStyle: 'medium', timeStyle: 'short' })}</time>
      </div>
      <button className="thread-action has-tooltip tooltip-right" data-tooltip={t('Download conversation')}
        aria-label={t('Download conversation')} onClick={() => download(conversation, user)}><ArrowDownToLine size={19}/></button>
    </header>
    <div className="thread-log" ref={transcript} role="log" aria-label={t('Conversation messages')} tabIndex={0}>
      <div className="thread-content">
        {messages.map(message => message.role === 'assistant'
          ? <Answer key={message.id} message={message} t={t} onCitation={onCitation}/>
          : <article className="chat-question" key={message.id} aria-label={user}>
              <button type="button" className="thread-action has-tooltip" aria-label={t('Reuse question')}
                data-tooltip={t('Reuse question')} onClick={() => composer.current?.reuse(message.content)}><PencilLine size={16}/></button>
              <div>{message.content}</div>
            </article>)}
        {running && <p role="status">{t('Retrieving evidence…')}</p>}
        {error && <p role="alert" className="knowledge-error">{t(error)}</p>}
        {!running && !disabled && suggestions.length > 0 && <div className="thread-suggestions" role="group" aria-label={t('Suggested questions')}>
          {suggestions.map(prompt => <button key={prompt} onClick={() => onSend(t(prompt))}>
            <ArrowUpRight size={15}/>{t(prompt)}
          </button>)}
        </div>}
      </div>
    </div>
    <ChatComposer ref={composer} followUp initialDraft={initialDraft} t={t} onSend={onSend}
      mode={mode} onModeChange={onModeChange} running={running} disabled={disabled}/>
  </section>
}
