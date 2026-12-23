import type { CaseResult, Run } from '../../lib/evaluationApi'
import { cn } from '../../lib/utils'

export const SUMMARY_METRICS = [
  'recall_at_k', 'mrr', 'citation_precision', 'citation_recall', 'answer_f1', 'key_fact_recall',
  'abstention_accuracy', 'access_violations', 'latency_ms_p95', 'cost_usd',
] as const
const CASE_METRICS = ['recall_at_k', 'citation_precision', 'answer_f1'] as const
// Lower is better for these; every other metric improves upward.
const LOWER_IS_BETTER = new Set(['access_violations', 'latency_ms_p95', 'cost_usd'])

export function formatMetric(value: unknown): string {
  if (value === null || value === undefined) return '—'
  if (typeof value === 'boolean') return value ? 'yes' : 'no'
  if (typeof value !== 'number') return String(value)
  return Number.isInteger(value) ? String(value) : value.toFixed(3)
}

function delta(name: string, a: unknown, b: unknown) {
  if (typeof a !== 'number' || typeof b !== 'number' || a === b) return null
  const better = LOWER_IS_BETTER.has(name) ? b < a : b > a
  const sign = b > a ? '+' : ''
  return <span className={cn('ml-1 text-xs', better ? 'text-emerald-700' : 'text-red-700')}>{sign}{formatMetric(b - a)}</span>
}

export function runLabel(run: Run) {
  return `${run.configuration_id} · ${run.id.slice(-6)}`
}

type Props = { baseline: Run; candidate: Run; baselineResults: CaseResult[]; candidateResults: CaseResult[] }

export function RunComparison({ baseline, candidate, baselineResults, candidateResults }: Props) {
  const byCase = new Map(candidateResults.map(result => [result.case_id, result]))
  const cases = [...new Set([...baselineResults.map(r => r.case_id), ...byCase.keys()])]
  const before = new Map(baselineResults.map(result => [result.case_id, result]))
  return (
    <section aria-label="Run comparison" className="space-y-4">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-[var(--muted-foreground)]">
            <th className="py-1">Metric</th><th>{runLabel(baseline)}</th><th>{runLabel(candidate)}</th>
          </tr>
        </thead>
        <tbody>
          {SUMMARY_METRICS.map(name => (
            <tr key={name} className="border-t border-[var(--border)]">
              <th scope="row" className="py-1 text-left font-normal">{name}</th>
              <td>{formatMetric(baseline.metrics[name])}</td>
              <td>{formatMetric(candidate.metrics[name])}{delta(name, baseline.metrics[name], candidate.metrics[name])}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <table className="w-full text-sm">
        <caption className="mb-1 text-left font-medium">Per case (baseline → candidate)</caption>
        <thead>
          <tr className="text-left text-[var(--muted-foreground)]">
            <th className="py-1">Case</th>
            {CASE_METRICS.map(name => <th key={name}>{name}</th>)}
            <th>Access violations</th>
          </tr>
        </thead>
        <tbody>
          {cases.map(caseId => {
            const a = before.get(caseId)
            const b = byCase.get(caseId)
            const violations = [...(a?.access_violation_chunk_ids ?? []), ...(b?.access_violation_chunk_ids ?? [])]
            return (
              <tr key={caseId} className={cn('border-t border-[var(--border)]', violations.length > 0 && 'bg-red-50')}>
                <th scope="row" className="py-1 text-left font-normal">{caseId}</th>
                {CASE_METRICS.map(name => (
                  <td key={name}>
                    {formatMetric(a?.error ?? a?.metrics[name])} → {formatMetric(b?.error ?? b?.metrics[name])}
                  </td>
                ))}
                <td>{violations.length ? [...new Set(violations)].join(', ') : 'none'}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}
