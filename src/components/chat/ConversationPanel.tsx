import { memo, type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowDownToLine, ArrowUpRight, Check, Copy, PencilLine, Sparkles } from 'lucide-react'
import { prompts, type Conversation, type Message } from '../../lib/demo'
import { LANGUAGES, translate, type Language, type TranslationKey } from '../../lib/i18n'
import { ChatComposer, type ComposerHandle } from './ChatComposer'
import { DemoChartView, chartText } from '../DemoChart'

type Translator = (key: TranslationKey) => string
type Props = {
  conversation: Conversation
  user: string
  t: Translator
  language: Language
  composer: RefObject<ComposerHandle | null>
  initialDraft: string
  onSend: (value: string) => void
  storageError: boolean
}

function messageText(message: Message, t: Translator) {
  return message.chart?.type === 'documents-by-department'
    ? message.content + '\n\n' + chartText(t)
    : message.content
}

function download(chat: Conversation, user: string, t: Translator) {
  const lines = chat.messages.map(message =>
    (message.role === 'user' ? user : 'EKE Assistant') + '\n' + messageText(message, t))
  const text = [t('Demo mode'), ...lines].join('\n\n')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
  link.download = 'EKE-chat-' + chat.updatedAt + '.txt'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

const Answer = memo(function Answer({ message, t }: { message: Message; t: Translator }) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle')
  useEffect(() => {
    if (status === 'idle') return
    const timer = setTimeout(() => setStatus('idle'), 2400)
    return () => clearTimeout(timer)
  }, [status])
  async function copy() {
    try {
      await navigator.clipboard.writeText(messageText(message, t))
      setStatus('copied')
    } catch { setStatus('failed') }
  }
  return <article className="chat-answer" aria-label="EKE Assistant">
    <div className="chat-response">{message.content}</div>
    {message.chart?.type === 'documents-by-department' && <DemoChartView t={t}/>}
    <footer>
      <span><Sparkles size={14}/>{t('Demo response')}</span>
      <button type="button" onClick={copy} aria-live="polite">
        {status === 'copied' ? <Check size={15}/> : <Copy size={15}/>}
        {t(status === 'copied' ? 'Copied' : 'Copy')}
      </button>
    </footer>
    {status === 'failed' && <p role="status">{t('Unable to copy. Please copy the text manually.')}</p>}
  </article>
})

export function ConversationPanel({ conversation, user, t, language, composer, initialDraft, onSend, storageError }: Props) {
  const transcript = useRef<HTMLDivElement>(null)
  const { messages, updatedAt } = conversation
  const date = new Date(updatedAt)
  const asked = new Set(messages.filter(m => m.role === 'user').map(m => m.content))
  const suggestions = prompts.filter(prompt =>
    !LANGUAGES.some(({ code }) => asked.has(translate(code, prompt)))
  ).slice(0, 3)

  useLayoutEffect(() => {
    if (transcript.current) transcript.current.scrollTop = 0
  }, [messages])

  return <section className="chat-panel" aria-label={t('Conversation messages')}>
    <header className="thread-header">
      <span className="thread-logo"><Sparkles size={23}/></span>
      <div className="thread-identity">
        <h1>EKE Assistant</h1>
        <time dateTime={date.toISOString()}>{date.toLocaleString(language, { dateStyle: 'medium', timeStyle: 'short' })}</time>
      </div>
      <button className="thread-action has-tooltip tooltip-right" data-tooltip={t('Download conversation')}
        aria-label={t('Download conversation')} onClick={() => download(conversation, user, t)}><ArrowDownToLine size={19}/></button>
    </header>
    <div className="thread-log" ref={transcript} role="log" aria-label={t('Conversation messages')} tabIndex={0}>
      <div className="thread-content">
        {messages.map(message => message.role === 'assistant'
          ? <Answer key={message.id} message={message} t={t}/>
          : <article className="chat-question" key={message.id} aria-label={user}>
              <button type="button" className="thread-action has-tooltip" aria-label={t('Reuse question')}
                data-tooltip={t('Reuse question')} onClick={() => composer.current?.reuse(message.content)}><PencilLine size={16}/></button>
              <div>{message.content}</div>
            </article>)}
        {suggestions.length > 0 && <div className="thread-suggestions" role="group" aria-label={t('Suggested questions')}>
          {suggestions.map(prompt => <button key={prompt} onClick={() => onSend(t(prompt))}>
            <ArrowUpRight size={15}/>{t(prompt)}
          </button>)}
        </div>}
      </div>
    </div>
    <ChatComposer ref={composer} followUp initialDraft={initialDraft} t={t} onSend={onSend} storageError={storageError}/>
  </section>
}
