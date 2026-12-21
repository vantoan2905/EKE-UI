import { useEffect, useRef, useState } from 'react'
import { requestMode, type AnswerMode, type Conversation } from '../../lib/chat'
import { knowledgeApi, KnowledgeApiError } from '../../lib/knowledgeApi'
import { knowledgeError } from '../knowledge/KnowledgeStatus'

export function useConversations() {
  const [chats, setChats] = useState<Conversation[]>([])
  const requests = useRef(new Map<string, AbortController>())

  function abortAll() {
    for (const request of requests.current.values()) request.abort()
    requests.current.clear()
  }

  useEffect(() => () => abortAll(), [])

  function clear() {
    abortAll()
    setChats([])
  }

  function remove(id: string) {
    requests.current.get(id)?.abort()
    requests.current.delete(id)
    setChats(previous => previous.filter(chat => chat.id !== id))
  }

  function ask(current: Conversation | undefined, text: string, mode: AnswerMode): string | null {
    const question = text.trim()
    if (!question || question.length > 2000 || (current && requests.current.has(current.id))) return null
    const id = current?.id ?? crypto.randomUUID()
    const request = new AbortController()
    requests.current.set(id, request)
    const chat: Conversation = {
      id,
      title: current?.title ?? question.slice(0, 42) + (question.length > 42 ? '…' : ''),
      messages: [...(current?.messages ?? []), { id: crypto.randomUUID(), role: 'user', content: question }],
      updatedAt: Date.now(),
      running: true,
      error: null,
    }
    setChats(previous => [chat, ...previous.filter(item => item.id !== id)])

    void knowledgeApi.ask(question, undefined, undefined, requestMode(mode), request.signal).then(answer => {
      if (request.signal.aborted) return
      setChats(previous => previous.map(item => item.id === id ? {
        ...item,
        running: false,
        messages: [...item.messages, { id: crypto.randomUUID(), role: 'assistant', content: answer.answer, answer }],
      } : item))
    }).catch(error => {
      if (request.signal.aborted) return
      // Do not retain retrieved evidence after the server denies the session or access.
      const denied = error instanceof KnowledgeApiError && [401, 403].includes(error.status)
      if (denied) abortAll()
      setChats(previous => previous.map(item => {
        const updated = denied ? { ...item, running: false, messages: item.messages.filter(message => message.role === 'user') } : item
        return item.id === id ? { ...updated, running: false, error: knowledgeError(error) } : updated
      }))
    }).finally(() => {
      if (requests.current.get(id) === request) requests.current.delete(id)
    })
    return id
  }

  return { chats, ask, remove, clear }
}
