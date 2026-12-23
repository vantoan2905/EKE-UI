import { useMemo, useState } from 'react'
import { MessageSquare, Plus, Search, X } from 'lucide-react'
import type { Conversation } from '../../lib/chat'
import type { Language, TranslationKey } from '../../lib/i18n'
import { Button } from '../ui/button'

type Props = {
  chats: Conversation[]
  activeId: string | null
  language: Language
  t: (key: TranslationKey) => string
  onCreate: () => void
  onOpen: (id: string) => void
  onDelete: (id: string) => void
}

export function ChatHistory({ chats, activeId, language, t, onCreate, onOpen, onDelete }: Props) {
  const [query, setQuery] = useState('')
  const search = query.trim().toLocaleLowerCase(language)
  const results = useMemo(() => {
    const matches = (text: string) => text.toLocaleLowerCase(language).includes(search)
    return search ? chats.filter(chat => matches(chat.title) || chat.messages.some(m => matches(m.content))) : chats
  }, [chats, search, language])
  const stamp = useMemo(() => new Intl.DateTimeFormat(language, {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  }), [language])
  return <>
    <Button className="new-chat has-tooltip" aria-label={t('New conversation')} data-tooltip={t('Start a new conversation')}
      onClick={() => { setQuery(''); onCreate() }}>
      <Plus size={18}/><span className="new-chat-label">{t('New conversation')}</span>
    </Button>
    {(chats.length > 0 || query.length > 0) && <>
      <label className="history-search">
        <Search size={16}/>
        <input type="search" value={query} onChange={event => setQuery(event.target.value)}
          aria-label={t('Search conversations')} placeholder={t('Search conversations')}/>
      </label>
      <div className="history-heading"><span>{t('RECENT')}</span><span>{results.length}</span></div>
    </>}
    <nav className="history" aria-label={t('Conversation history')}>
      {search && !results.length && <p className="history-empty">{t('No matching conversations.')}</p>}
      {results.map(chat => <div key={chat.id} className={'history-row ' + (chat.id === activeId ? 'history-active' : '')}>
        <button className="history-item" onClick={() => onOpen(chat.id)} aria-label={chat.title}
          aria-current={chat.id === activeId ? 'page' : undefined} title={chat.title}>
          <MessageSquare size={16}/>
          <span className="history-label">
            <span>{chat.title}</span>
            <time dateTime={new Date(chat.updatedAt).toISOString()}>{stamp.format(chat.updatedAt)}</time>
          </span>
        </button>
        <button type="button" className="history-delete" aria-label={t('Delete conversation') + ': ' + chat.title}
          title={t('Delete conversation')} onClick={() => onDelete(chat.id)}><X size={14}/></button>
      </div>)}
    </nav>
  </>
}
