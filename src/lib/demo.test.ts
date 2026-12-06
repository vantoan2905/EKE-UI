import { describe, expect, it } from 'vitest'
import { CHAT_KEY, demoReply, readConversations } from './demo'

describe('demo chat', () => {
  it('labels replies as examples', () => {
    for (const question of ['Atlas', 'access control', 'find documents', 'hello']) {
      expect(demoReply(question)).toContain('Example response')
    }
  })
  it('loads valid saved conversations and ignores malformed data', () => {
    const valid = { id: '1', title: 'Chat', updatedAt: 1, messages: [{ id: 'm', role: 'user', content: 'Hi' }] }
    const storage = { getItem: (key: string) => key === CHAT_KEY ? JSON.stringify([valid, { id: 'broken' }]) : null } as Storage
    expect(readConversations(storage)).toEqual([valid])
    expect(readConversations({ getItem: () => '{' } as unknown as Storage)).toEqual([])
  })
})
