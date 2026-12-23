import { API_BASE_URL, TOKEN_KEY } from './auth'

export type Configuration = { id: string; retriever: string; top_k: number; answer_mode: string; options: Record<string, unknown> }
export type Experiment = {
  id: string; name: string; dataset_id: string; dataset_version: number
  created_at: string | null; configurations: Configuration[]
}
export type Metrics = Record<string, number | string | null | Record<string, unknown> | unknown[]>
export type Run = {
  id: string; experiment_id: string; configuration_id: string; status: string
  evaluator_version: string; dataset_version: number; dataset_checksum: string; code_version: string
  configuration: Record<string, unknown>; metrics: Metrics; error: string | null
  created_at: string | null; started_at: string | null; finished_at: string | null
}
export type CaseResult = {
  case_id: string; retrieved_chunk_ids: string[]; answer_citation_chunk_ids: string[]
  latency_ms: number; input_tokens: number; output_tokens: number
  metrics: Record<string, number | boolean | null>; access_violation_chunk_ids: string[]
  abstained: boolean; error: string | null
}
export type KindSummary = {
  requests: number; errors: number; denied: number; latency_ms_p50: number; latency_ms_p95: number
  input_tokens: number; output_tokens: number
}
export type ObservabilitySummary = {
  scope: 'user' | 'organization'; hours: number
  kinds: Record<string, KindSummary>; denials_by_reason: Record<string, number>
}
export type TraceScope = 'mine' | 'organization'

export const TERMINAL_STATUSES = new Set(['succeeded', 'failed', 'illustrative'])

export class EvaluationApiError extends Error {
  constructor(public status: number, public detail?: string) { super(`Evaluation API request failed (${status})`) }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = sessionStorage.getItem(TOKEN_KEY)
  if (!token) throw new EvaluationApiError(401)
  const headers = new Headers(options.headers)
  headers.set('Authorization', `Bearer ${token}`)
  const result = await fetch(`${API_BASE_URL}${path}`, { ...options, headers })
  if (!result.ok) {
    let detail: string | undefined
    try {
      const payload = await result.json()
      if (typeof payload?.detail === 'string') detail = payload.detail
    } catch { /* HTTP status is sufficient when no JSON error is returned. */ }
    throw new EvaluationApiError(result.status, detail)
  }
  return await result.json() as T
}

const id = encodeURIComponent

export const evaluationApi = {
  experiments: () => request<Experiment[]>('/experiments'),
  runs: (experimentId: string) => request<Run[]>(`/experiments/${id(experimentId)}/runs`),
  run: (runId: string) => request<Run>(`/runs/${id(runId)}`),
  results: (runId: string) => request<CaseResult[]>(`/runs/${id(runId)}/results`),
  // Background runs are queued for the worker; poll `run` until the status is terminal.
  startRun: (experimentId: string, configurationId: string) => request<Run>(`/experiments/${id(experimentId)}/runs`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ configuration_id: configurationId, background: true }),
  }),
  summary: (scope: TraceScope = 'mine', hours = 24) =>
    request<ObservabilitySummary>(`/observability/summary?scope=${scope}&hours=${hours}`),
}
