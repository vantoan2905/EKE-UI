import { API_BASE_URL, TOKEN_KEY } from './auth'
import type { OcrSourceLocation } from '../components/ocrSourceLocation'

export type Identity = {
  user_id: string
  organization_id: string
  role: string
  departments: string[]
  projects: string[]
  capabilities: string[]
  workspaces: { id: string; name: string }[]
}
export type Membership = { user_id: string; name: string; email: string | null; role: string; departments: string[]; projects: string[] }
export type MembershipSettings = Pick<Membership, 'role' | 'departments' | 'projects'>
export type AccessSettings = { classification: string; departments: string[]; projects: string[]; restricted_access: boolean; granted_users: string[] }
export type DocumentMetadata = { title: string; document_type: string; tags: string[] }
export type LibraryDocument = DocumentMetadata & {
  id: string; version: number; classification: string; workspace_id: string
  current_version_id: string | null; latest_version_id: string | null; latest_status: string | null
  can_write: boolean; can_manage_access: boolean
}
export type LibraryFilters = { query: string; document_type?: string; media_type?: string; tag?: string; workspace_id?: string }
export type VersionSummary = {
  id: string; number: number; status: string; created_at: string
  author_user_id: string; parent_id: string | null; revision: number
}
export type DocumentField = { name: string; value: string; evidence: string; start: number; end: number; reviewed_value?: string | null }
export type Version = VersionSummary & {
  document_id: string; markdown: string; raw_markdown: string; source_locations: OcrSourceLocation[]; raw_source_locations?: OcrSourceLocation[]
  fields: DocumentField[]; image_urls: Record<string, string>; pages: number; engine: string; is_mock: boolean
  filename: string | null; media_type: string | null; job_id: string | null; job_error: string | null; can_write: boolean
}
export type Job = { id: string; document_id: string; version_id: string; status: string; error: string | null }
export type Citation = {
  chunk_id: string; document_id: string; title: string; version: number; version_id: string | null
  quote: string; source_locations: OcrSourceLocation[]
  reference?: string | null
}
export type Answer = { answer: string; answer_mode: string; citations: Citation[] }
export type DocumentText = {
  id: string; title: string; version: number; classification: string
  chunks: { id: string; text: string }[]
}
export type GraphNode = { id: string; label: string; kind: string }
export type GraphEdge = { source: string; target: string; relationship: string; document_id: string; version_id: string | null; evidence: string; source_locations: OcrSourceLocation[] }
export type KnowledgeGraph = { nodes: GraphNode[]; edges: GraphEdge[] }

export class KnowledgeApiError extends Error {
  constructor(public status: number, public detail?: string) { super(`Knowledge API request failed (${status})`) }
}

async function response(path: string, options: RequestInit = {}) {
  const token = sessionStorage.getItem(TOKEN_KEY)
  if (!token) throw new KnowledgeApiError(401)
  const headers = new Headers(options.headers)
  headers.set('Authorization', `Bearer ${token}`)
  const result = await fetch(`${API_BASE_URL}${path}`, { ...options, headers })
  if (!result.ok) {
    let detail: string | undefined
    try {
      const payload = await result.json()
      if (typeof payload?.detail === 'string') detail = payload.detail
    } catch { /* HTTP status is sufficient when no JSON error is returned. */ }
    throw new KnowledgeApiError(result.status, detail)
  }
  return result
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const result = await response(path, options)
  return result.status === 204 ? undefined as T : await result.json() as T
}

const json = (method: string, body: unknown): RequestInit => ({
  method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
})
const doc = (id: string) => `/documents/${encodeURIComponent(id)}`
const version = (id: string, revision: string) => `${doc(id)}/versions/${encodeURIComponent(revision)}`
const org = (id: string) => `/organizations/${encodeURIComponent(id)}/members`

export const knowledgeApi = {
  identity: (signal?: AbortSignal) => request<Identity>('/identity/me', { signal }),
  search: (filters: LibraryFilters, offset: number, signal?: AbortSignal) =>
    request<{ documents: LibraryDocument[]; total: number }>('/documents/search', {
      ...json('POST', { ...filters, offset, limit: 25 }), signal,
    }),
  document: (id: string, signal?: AbortSignal) => request<LibraryDocument>(`${doc(id)}/library`, { signal }),
  documentText: (id: string, signal?: AbortSignal) => request<DocumentText>(doc(id), { signal }),
  create: (file: File, metadata: object, runId?: string) => {
    const body = new FormData()
    if (!runId) body.append('file', file)
    body.append('metadata', JSON.stringify({ ...metadata, ocr_run_id: runId }))
    return request<Job>('/documents', { method: 'POST', body })
  },
  update: (id: string, metadata: DocumentMetadata) => request<LibraryDocument>(doc(id), json('PATCH', metadata)),
  archive: (id: string) => request<void>(`${doc(id)}/archive`, { method: 'POST' }),
  versions: (id: string, signal?: AbortSignal) => request<VersionSummary[]>(`${doc(id)}/versions`, { signal }),
  version: (id: string, revision: string, signal?: AbortSignal) => request<Version>(version(id, revision), { signal }),
  newVersion: (id: string, file: File, extractFields: boolean, engine?: string) => {
    const body = new FormData()
    body.append('file', file)
    body.append('extract_fields', String(extractFields))
    if (engine) body.append('engine', engine)
    return request<Job>(`${doc(id)}/versions`, { method: 'POST', body })
  },
  review: (id: string, item: Version, markdown: string, reviewedValues: (string | null)[]) =>
    request<Version>(`${version(id, item.id)}/review`, json('PATCH', { revision: item.revision, markdown, reviewed_values: reviewedValues })),
  publish: (id: string, item: Version) => request<Version>(`${version(id, item.id)}/publish`, json('POST', { revision: item.revision })),
  restore: (id: string, item: Version) => request<Version>(`${version(id, item.id)}/restore`, { method: 'POST' }),
  createEdit: (id: string, item: Version) => request<Version>(`${version(id, item.id)}/edit`, { method: 'POST' }),
  file: async (id: string, revision: string, signal?: AbortSignal) =>
    (await response(`${version(id, revision)}/file`, { signal })).blob(),
  retry: (id: string, job: string) => request<Job>(`${doc(id)}/jobs/${encodeURIComponent(job)}/retry`, { method: 'POST' }),
  access: (id: string, signal?: AbortSignal) => request<AccessSettings>(`${doc(id)}/access`, { signal }),
  updateAccess: (id: string, body: AccessSettings) => request<AccessSettings>(`${doc(id)}/access`, json('PATCH', body)),
  members: (id: string, signal?: AbortSignal) => request<Membership[]>(org(id), { signal }),
  assign: (id: string, email: string, settings: MembershipSettings) => request<Membership>(org(id), json('POST', { email, ...settings })),
  updateMember: (id: string, userId: string, settings: MembershipSettings) =>
    request<Membership>(`${org(id)}/${encodeURIComponent(userId)}`, json('PATCH', settings)),
  ask: (question: string, documentId?: string, versionId?: string, mode?: string, signal?: AbortSignal) =>
    request<Answer>('/chat/ask', {
      ...json('POST', { question, document_id: documentId, version_id: versionId, mode }), signal,
    }),
  graph: (query: string, signal?: AbortSignal) =>
    request<KnowledgeGraph>(`/graph/explore?${new URLSearchParams({ query })}`, { signal }),
}

export function splitList(value: string): string[] {
  return [...new Set(value.split(',').map(part => part.trim()).filter(Boolean))]
}
