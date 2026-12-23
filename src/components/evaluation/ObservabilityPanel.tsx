import { useEffect, useState } from 'react'
import { evaluationApi, EvaluationApiError, type ObservabilitySummary, type TraceScope } from '../../lib/evaluationApi'

export function ObservabilityPanel({ hours = 24 }: { hours?: number }) {
  const [scope, setScope] = useState<TraceScope>('mine')
  const [summary, setSummary] = useState<ObservabilitySummary | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    setError(null)
    evaluationApi.summary(scope, hours).then(
      result => { if (active) setSummary(result) },
      (reason: unknown) => {
        if (!active) return
        setSummary(null)
        setError(reason instanceof EvaluationApiError && reason.status === 403
          ? 'Organization traces need the trace:read permission.'
          : 'Unable to load the summary.')
      },
    )
    return () => { active = false }
  }, [scope, hours])

  const kinds = Object.entries(summary?.kinds ?? {})
  const denials = Object.entries(summary?.denials_by_reason ?? {})
  return (
    <section aria-label="Observability" className="space-y-3 rounded-lg border border-[var(--border)] bg-[var(--card)] p-4">
      <header className="flex items-center justify-between gap-2">
        <h2 className="font-medium">Requests in the last {hours} h</h2>
        <label className="text-sm">
          Scope{' '}
          <select value={scope} onChange={event => setScope(event.target.value as TraceScope)}
            className="rounded border border-[var(--border)] bg-transparent px-2 py-1">
            <option value="mine">Mine</option>
            <option value="organization">Organization</option>
          </select>
        </label>
      </header>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {summary && kinds.length === 0 && <p className="text-sm">No requests recorded.</p>}
      {kinds.length > 0 && (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[var(--muted-foreground)]">
              <th className="py-1">Kind</th><th>Requests</th><th>Errors</th><th>Denied</th>
              <th>p50 ms</th><th>p95 ms</th><th>Tokens in/out</th>
            </tr>
          </thead>
          <tbody>
            {kinds.map(([kind, item]) => (
              <tr key={kind} className="border-t border-[var(--border)]">
                <th scope="row" className="py-1 text-left font-normal">{kind}</th>
                <td>{item.requests}</td><td>{item.errors}</td><td>{item.denied}</td>
                <td>{item.latency_ms_p50}</td><td>{item.latency_ms_p95}</td>
                <td>{item.input_tokens}/{item.output_tokens}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {denials.length > 0 && (
        <p className="text-sm">
          Access denials: {denials.map(([reason, count]) => `${reason} (${count})`).join(', ')}
        </p>
      )}
    </section>
  )
}
