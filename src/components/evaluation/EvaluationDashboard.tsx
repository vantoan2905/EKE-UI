import { useCallback, useEffect, useState } from 'react'
import {
  evaluationApi, EvaluationApiError, TERMINAL_STATUSES, type CaseResult, type Experiment, type Run,
} from '../../lib/evaluationApi'
import { Button } from '../ui/button'
import { ObservabilityPanel } from './ObservabilityPanel'
import { formatMetric, RunComparison, runLabel } from './RunComparison'

const POLL_MS = 2000

function message(error: unknown) {
  if (error instanceof EvaluationApiError) {
    if (error.status === 401) return 'Your session has expired. Sign in again.'
    if (error.status === 403) return 'Evaluation needs the experiment:run permission.'
    if (error.status === 404) return 'The experiment or run is unavailable.'
  }
  return 'Unable to complete the request. Try again.'
}

/** Experiments, background runs, a two-run comparison and the request summary. */
export function EvaluationDashboard({ pollMs = POLL_MS }: { pollMs?: number }) {
  const [experiments, setExperiments] = useState<Experiment[]>([])
  const [experimentId, setExperimentId] = useState('')
  const [runs, setRuns] = useState<Run[]>([])
  const [pair, setPair] = useState<[string, string]>(['', ''])
  const [results, setResults] = useState<Record<string, CaseResult[]>>({})
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    evaluationApi.experiments().then(items => {
      setExperiments(items)
      setExperimentId(current => current || items[0]?.id || '')
    }, reason => setError(message(reason)))
  }, [])

  const loadRuns = useCallback(async (id: string) => {
    if (!id) return
    try {
      setRuns(await evaluationApi.runs(id))
    } catch (reason) { setError(message(reason)) }
  }, [])
  useEffect(() => { setPair(['', '']); void loadRuns(experimentId) }, [experimentId, loadRuns])

  const pending = runs.filter(run => !TERMINAL_STATUSES.has(run.status)).map(run => run.id).join(',')
  useEffect(() => {
    if (!pending) return
    const timer = setInterval(async () => {
      try {
        const updated = await Promise.all(pending.split(',').map(id => evaluationApi.run(id)))
        const byId = new Map(updated.map(run => [run.id, run]))
        setRuns(current => current.map(run => byId.get(run.id) ?? run))
      } catch (reason) { setError(message(reason)) }
    }, pollMs)
    return () => clearInterval(timer)
  }, [pending, pollMs])

  useEffect(() => {
    for (const runId of pair) {
      const run = runs.find(item => item.id === runId)
      if (!run || !TERMINAL_STATUSES.has(run.status) || results[runId]) continue
      evaluationApi.results(runId).then(
        items => setResults(current => ({ ...current, [runId]: items })),
        reason => setError(message(reason)),
      )
    }
  }, [pair, runs, results])

  async function start(configurationId: string) {
    setError(null)
    try {
      const run = await evaluationApi.startRun(experimentId, configurationId)
      setRuns(current => [run, ...current])
    } catch (reason) { setError(message(reason)) }
  }

  const experiment = experiments.find(item => item.id === experimentId)
  const [baseline, candidate] = pair.map(id => runs.find(run => run.id === id))
  const finished = runs.filter(run => TERMINAL_STATUSES.has(run.status))
  return (
    <div className="space-y-4 p-4">
      <header className="flex flex-wrap items-center gap-3">
        <h1 className="text-lg font-semibold">Evaluation</h1>
        <label className="text-sm">
          Experiment{' '}
          <select value={experimentId} onChange={event => setExperimentId(event.target.value)}
            className="rounded border border-[var(--border)] bg-transparent px-2 py-1">
            {experiments.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
      </header>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {experiment && (
        <section aria-label="Configurations" className="flex flex-wrap gap-2">
          {experiment.configurations.map(configuration => (
            <Button key={configuration.id} variant="outline" size="sm" onClick={() => void start(configuration.id)}>
              Run {configuration.id}
            </Button>
          ))}
        </section>
      )}
      <section aria-label="Runs" className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-4">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[var(--muted-foreground)]">
              <th className="py-1">Run</th><th>Status</th><th>Recall@k</th><th>Citation P</th>
              <th>Answer F1</th><th>Access violations</th>
            </tr>
          </thead>
          <tbody>
            {runs.map(run => (
              <tr key={run.id} className="border-t border-[var(--border)]">
                <th scope="row" className="py-1 text-left font-normal">{runLabel(run)}</th>
                <td>{run.status}{run.error ? ` (${run.error})` : ''}</td>
                <td>{formatMetric(run.metrics.recall_at_k)}</td>
                <td>{formatMetric(run.metrics.citation_precision)}</td>
                <td>{formatMetric(run.metrics.answer_f1)}</td>
                <td className={Number(run.metrics.access_violations) > 0 ? 'font-semibold text-red-700' : undefined}>
                  {formatMetric(run.metrics.access_violations)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {runs.length === 0 && <p className="text-sm">No runs yet.</p>}
      </section>
      {finished.length >= 2 && (
        <section aria-label="Compare" className="space-y-3 rounded-lg border border-[var(--border)] bg-[var(--card)] p-4">
          <div className="flex flex-wrap gap-3 text-sm">
            {(['Baseline', 'Candidate'] as const).map((label, index) => (
              <label key={label}>
                {label}{' '}
                <select value={pair[index]} className="rounded border border-[var(--border)] bg-transparent px-2 py-1"
                  onChange={event => setPair(current => index === 0
                    ? [event.target.value, current[1]] : [current[0], event.target.value])}>
                  <option value="">Choose a run</option>
                  {finished.map(run => <option key={run.id} value={run.id}>{runLabel(run)}</option>)}
                </select>
              </label>
            ))}
          </div>
          {baseline && candidate && results[baseline.id] && results[candidate.id] && (
            <RunComparison baseline={baseline} candidate={candidate}
              baselineResults={results[baseline.id]} candidateResults={results[candidate.id]}/>
          )}
        </section>
      )}
      <ObservabilityPanel/>
    </div>
  )
}
