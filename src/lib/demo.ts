import type { Language, TranslationKey } from './i18n'
export type DemoChart = { type: 'documents-by-department' }
export type Message = { id: string; role: 'user' | 'assistant'; content: string; chart?: DemoChart }
export type Conversation = { id: string; title: string; messages: Message[]; updatedAt: number }
export const SESSION_KEY = 'eke-ops-demo-session-v1'
export const CHAT_KEY = 'eke-ops-demo-chats-v1'
export const prompts: TranslationKey[] = ['Summarize project Atlas', 'How can I find documents?', 'How does access control work?', 'Show documents by department']
export function demoReply(question: string, language: Language = 'en'): string {
  if (language === 'vi') {
    const value = question.toLocaleLowerCase('vi')
    if (isChartQuestion(question)) return 'Đây là biểu đồ minh họa sử dụng dữ liệu giả lập.'
    if (value.includes('atlas')) return 'Câu trả lời minh họa: Atlas là một dự án giả lập trong bộ dữ liệu EKE-Ops. Khi kết nối hệ thống thực, trợ lý có thể tìm và tóm tắt tài liệu bạn được phép xem kèm dẫn nguồn.'
    if (value.includes('quyền') || value.includes('truy cập') || value.includes('access')) return 'Câu trả lời minh họa: quyền truy cập có thể phụ thuộc vào tổ chức, vai trò, phòng ban và dự án. Bản demo chưa kiểm tra quyền hoặc kết nối dữ liệu thực.'
    if (value.includes('tài liệu') || value.includes('tìm') || value.includes('document')) return 'Câu trả lời minh họa: bạn có thể đặt câu hỏi bằng ngôn ngữ tự nhiên. Chức năng tìm kiếm sẽ được kết nối khi API sẵn sàng.'
    return 'Câu trả lời minh họa: trợ lý chưa kết nối AI hoặc dữ liệu doanh nghiệp. Hãy thử hỏi về dự án Atlas, tìm tài liệu hoặc quyền truy cập.'
  }
  const value = question.toLocaleLowerCase('en')
  if (isChartQuestion(question)) return 'Here is an example chart using fictional data.'
  if (value.includes('atlas')) return 'Example response: Atlas is a fictional project in the EKE-Ops dataset. Once connected to a real system, the assistant could find documents you can access and summarize their contents with citations.'
  if (value.includes('access') || value.includes('permission')) return 'Example response: access can depend on your organization, role, department, and project. This demo does not check permissions or connect to real data.'
  if (value.includes('document') || value.includes('find') || value.includes('search')) return 'Example response: you can ask questions in natural language. Document search can be connected when the search API is ready.'
  return 'Example response: this assistant is not connected to AI or enterprise data yet. Try asking about project Atlas, finding documents, or access control.'
}
export function isChartQuestion(question: string): boolean {
  const text = question.toLocaleLowerCase()
  return (/chart|graph|biểu đồ/.test(text) || text.includes('show documents')) && /department|phòng ban/.test(text)
}
export function newConversation(): Conversation { return { id: crypto.randomUUID(), title: 'New conversation', messages: [], updatedAt: Date.now() } }
export function readConversations(storage: Storage = localStorage): Conversation[] {
  try {
    const raw: unknown = JSON.parse(storage.getItem(CHAT_KEY) || '[]')
    if (!Array.isArray(raw)) return []
    return raw.filter((c): c is Conversation => c && typeof c.id === 'string' && typeof c.title === 'string' && typeof c.updatedAt === 'number' && Array.isArray(c.messages) && c.messages.every((m: Message) => m && typeof m.id === 'string' && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string'))
  } catch { return [] }
}
