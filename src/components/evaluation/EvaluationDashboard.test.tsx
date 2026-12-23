// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { evaluationApi, EvaluationApiError, type CaseResult, type Run } from '../../lib/evaluationApi'
import { EvaluationDashboard } from './EvaluationDashboard'

const experiment = {
  id: 'exp', name: 'Atlas', dataset_id: 'ds', dataset_version: 1, created_at: null,
  configurations: [
    { id: 'keyword', retriever: 'keyword', top_k: 3, answer_mode: 'extractive', options: {} },
    { id: 'agent', retriever: 'hybrid', top_k: 3, answer_mode: 'extractive', options: {} },
  ],
}
const run = (id: string, configuration: string, status: string, metrics: Run['metrics'] = {}): Run => ({
  id, experiment_id: 'exp', configuration_id: configuration, status, evaluator_version: 'rag-2',
  dataset_version: 1, dataset_checksum: 'sha256:x', code_version: 'test', configuration: {},
  metrics, error: null, created_at: null, started_at: null, finished_at: null,
})
const result = (caseId: string, f1: number, violations: string[] = []): CaseResult => ({
  case_id: caseId, retrieved_chunk_ids: [], answer_citation_chunk_ids: [], latency_ms: 1,
  input_tokens: 0, output_tokens: 0, metrics: { answer_f1: f1 },
  access_violation_chunk_ids: violations, abstained: false, error: null,
})

beforeEach(() => {
  vi.spyOn(evaluationApi, 'experiments').mockResolvedValue([experiment])
  vi.spyOn(evaluationApi, 'summary').mockResolvedValue({
    scope: 'user', hours: 24, denials_by_reason: { role_denied: 2 },
    kinds: { agent: { requests: 3, errors: 0, denied: 1, latency_ms_p50: 40, latency_ms_p95: 90, input_tokens: 10, output_tokens: 5 } },
  })
})
afterEach(() => { cleanup(); vi.restoreAllMocks() })

it('compares two finished runs per case and highlights access violations', async () => {
  const user = userEvent.setup()
  vi.spyOn(evaluationApi, 'runs').mockResolvedValue([
    run('run-aaaaaa', 'keyword', 'succeeded', { answer_f1: 0.3, access_violations: 0 }),
    run('run-bbbbbb', 'agent', 'succeeded', { answer_f1: 0.86, access_violations: 1 }),
  ])
  vi.spyOn(evaluationApi, 'results').mockImplementation(async id => id === 'run-aaaaaa'
    ? [result('case-eng', 0.3)]
    : [result('case-eng', 0.9, ['chunk-secret'])])
  render(<EvaluationDashboard/>)

  await user.selectOptions(await screen.findByLabelText('Baseline'), 'run-aaaaaa')
  await user.selectOptions(screen.getByLabelText('Candidate'), 'run-bbbbbb')
  const comparison = await screen.findByRole('region', { name: 'Run comparison' })
  const row = within(comparison).getByRole('row', { name: /case-eng/ })
  expect(row.textContent).toContain('0.300 → 0.900')
  expect(row.textContent).toContain('chunk-secret')
  expect(within(comparison).getByRole('row', { name: /^answer_f1/ }).textContent).toContain('+0.560')
  expect(await screen.findByText('Access denials: role_denied (2)')).toBeTruthy()
})

it('starts a background run and polls it until it finishes', async () => {
  const user = userEvent.setup()
  vi.spyOn(evaluationApi, 'runs').mockResolvedValue([])
  const start = vi.spyOn(evaluationApi, 'startRun').mockResolvedValue(run('run-queued', 'agent', 'queued'))
  vi.spyOn(evaluationApi, 'run')
    .mockResolvedValueOnce(run('run-queued', 'agent', 'running'))
    .mockResolvedValue(run('run-queued', 'agent', 'succeeded', { answer_f1: 0.86 }))
  render(<EvaluationDashboard pollMs={10}/>)

  await user.click(await screen.findByRole('button', { name: 'Run agent' }))
  expect(start).toHaveBeenCalledWith('exp', 'agent')
  const runs = screen.getByRole('region', { name: 'Runs' })
  await waitFor(() => expect(within(runs).getByRole('row', { name: /agent/ }).textContent).toContain('succeeded'))
  expect(within(runs).getByRole('row', { name: /agent/ }).textContent).toContain('0.860')
})

it('explains missing permissions', async () => {
  vi.mocked(evaluationApi.experiments).mockRejectedValue(new EvaluationApiError(403))
  vi.spyOn(evaluationApi, 'runs').mockResolvedValue([])
  render(<EvaluationDashboard/>)
  expect((await screen.findByRole('alert')).textContent).toBe('Evaluation needs the experiment:run permission.')
})
