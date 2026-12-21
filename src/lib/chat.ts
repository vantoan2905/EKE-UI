import type { TranslationKey } from './i18n'
import type { Answer } from './knowledgeApi'

export type AnswerMode = 'automatic' | 'openai' | 'extractive' | 'slm'
export const answerModes: Record<AnswerMode, TranslationKey> = {
  automatic: 'Automatic (server default)',
  openai: 'ChatGPT (OpenAI)',
  extractive: 'Extractive evidence',
  slm: 'Local SLM',
}

export function answerModeLabel(mode: string): TranslationKey {
  return mode === 'openai' ? answerModes.openai : mode === 'slm' ? answerModes.slm : answerModes.extractive
}

export function requestMode(mode: AnswerMode) {
  return mode === 'automatic' ? undefined : mode
}
export type Message =
  | { id: string; role: 'user'; content: string }
  | { id: string; role: 'assistant'; content: string; answer: Answer }

export type Conversation = {
  id: string
  title: string
  messages: Message[]
  updatedAt: number
  running: boolean
  error: TranslationKey | null
}

export const prompts: TranslationKey[] = [
  'Summarize the available documents',
  'What are the key findings?',
  'Find relevant policies and procedures',
  'What documents mention this topic?',
]
