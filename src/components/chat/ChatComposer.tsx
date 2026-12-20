import { useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from 'react'
import { ArrowUp, ChevronDown, CornerDownLeft, Lightbulb, Sparkles } from 'lucide-react'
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
  storageError: boolean
}

export function ChatComposer({ ref, initialDraft, followUp, t, onSend, storageError }: Props) {
  const [input, setInput] = useState(initialDraft)
  const editor = useRef<HTMLTextAreaElement>(null)

  useImperativeHandle(ref, () => ({
    value: input,
    clear: () => setInput(''),
    reuse(text) {
      setInput(value => value ? value + '\n' + text : text)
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
    if (!input.trim()) return
    onSend(input)
    editor.current?.focus()
  }

  const sendProps = {
    disabled: !input.trim(),
    'aria-label': t('Send message'),
    'data-tooltip': t('Send your message'),
  }

  return <div className={followUp ? 'thread-bottom' : 'composer-area'}>
    {storageError && <p className="storage-warning" role="status">{t('Unable to save in your browser; data may be lost on reload.')}</p>}
    <form className={followUp ? 'thread-compose' : 'composer'} onSubmit={event => { event.preventDefault(); submit() }}>
      <textarea ref={editor} aria-label={t('Enter your question')} rows={1}
        placeholder={t(followUp ? 'Ask a follow-up…' : 'Ask anything you would like to know...')}
        value={input} onChange={event => setInput(event.target.value)}
        onKeyDown={event => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault()
            submit()
          }
        }}/>
      {followUp ? <>
        <span className="thread-key"><CornerDownLeft size={13}/>{t('Press Enter to send')}</span>
        <button type="submit" className="thread-send has-tooltip tooltip-right" {...sendProps}><ArrowUp size={21}/></button>
      </> : <div className="composer-bottom">
        <span><Sparkles size={14}/> {t('Knowledge assistant')} <ChevronDown size={13}/></span>
        <div>
          <span className="enter-hint">{t('Press Enter to send')}</span>
          <Button className="has-tooltip tooltip-right" type="submit" size="icon" {...sendProps}><ArrowUp size={19}/></Button>
        </div>
      </div>}
    </form>
    <p className={followUp ? 'thread-notice' : 'composer-disclaimer'}>
      {!followUp && <><Lightbulb size={13}/> {t('Demo mode')} · </>}{t('Responses are examples and do not use real data.')}
    </p>
  </div>
}
