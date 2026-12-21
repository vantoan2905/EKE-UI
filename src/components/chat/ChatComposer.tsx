import { useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from 'react'
import { ArrowUp, CornerDownLeft } from 'lucide-react'
import { answerModes, type AnswerMode } from '../../lib/chat'
import type { TranslationKey } from '../../lib/i18n'
import { Button } from '../ui/button'

export type ComposerHandle = {
  value: string
  clear: () => void
  reuse: (text: string) => void
}

type Props = {
  ref: Ref<ComposerHandle>
  initialDraft: string
  followUp?: boolean
  t: (key: TranslationKey) => string
  onSend: (text: string) => void
  mode: AnswerMode
  onModeChange: (mode: AnswerMode) => void
  disabled?: boolean
  running?: boolean
}

export function ChatComposer({ ref, initialDraft, followUp, t, onSend, mode, onModeChange, disabled, running }: Props) {
  const [input, setInput] = useState(initialDraft)
  const editor = useRef<HTMLTextAreaElement>(null)

  useImperativeHandle(ref, () => ({
    value: input,
    clear: () => setInput(''),
    reuse(text) {
      setInput(value => (value ? value + '\n' + text : text).slice(0, 2000))
      editor.current?.focus()
    },
  }), [input])

  useLayoutEffect(() => {
    const area = editor.current
    if (!area || !followUp || globalThis.CSS?.supports?.('field-sizing', 'content')) return
    area.style.height = 'auto'
    area.style.height = area.scrollHeight + 'px'
  }, [input, followUp])

  function submit() {
    if (!input.trim() || disabled || running) return
    onSend(input)
    editor.current?.focus()
  }

  const sendProps = {
    disabled: !input.trim() || disabled || running,
    'aria-label': t('Send message'),
    'data-tooltip': t('Send your message'),
  }

  const model = <label className="chat-model"><span>{t('Answer model')}</span>
    <select aria-label={t('Answer model')} value={mode} disabled={running || disabled}
      onChange={event => onModeChange(event.target.value as AnswerMode)}>
      {Object.entries(answerModes).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
    </select>
  </label>

  return <div className={followUp ? 'thread-bottom' : 'composer-area'}>
    <form className={followUp ? 'thread-compose' : 'composer'} onSubmit={event => { event.preventDefault(); submit() }}>
      <textarea ref={editor} aria-label={t('Enter your question')} rows={1} maxLength={2000}
        disabled={disabled} placeholder={t(followUp ? 'Ask a follow-up…' : 'Ask anything you would like to know...')}
        value={input} onChange={event => setInput(event.target.value)}
        onKeyDown={event => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault()
            submit()
          }
        }}/>
      {followUp ? <>
        {model}
        <span className="thread-key"><CornerDownLeft size={13}/>{t('Press Enter to send')}</span>
        <button type="submit" className="thread-send has-tooltip tooltip-right" {...sendProps}><ArrowUp size={21}/></button>
      </> : <div className="composer-bottom">
        {model}
        <div><span className="enter-hint">{t('Press Enter to send')}</span>
          <Button className="has-tooltip tooltip-right" type="submit" size="icon" {...sendProps}><ArrowUp size={19}/></Button>
        </div>
      </div>}
    </form>
    <p className={followUp ? 'thread-notice' : 'composer-disclaimer'}>{t('Answers use documents you can access. History stays in this session.')}</p>
  </div>
}
