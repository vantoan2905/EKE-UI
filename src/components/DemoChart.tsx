import { lazy, Suspense } from 'react'
import type { TranslationKey } from '../lib/i18n'

const DepartmentPlot = lazy(() => import('./DepartmentPlot'))

const rows: { department: TranslationKey; value: number }[] = [
  { department: 'Engineering', value: 24 }, { department: 'Finance', value: 16 },
  { department: 'Operations', value: 19 }, { department: 'Security', value: 11 },
]

export function chartText(t: (key: TranslationKey) => string) {
  return [t('Documents by department'), ...rows.map(row => t(row.department) + ': ' + row.value)].join('\n')
}

export function DemoChartView({ t }: { t: (key: TranslationKey) => string }) {
  const data = rows.map(row => ({ name: t(row.department), value: row.value }))
  return <figure className="demo-chart" aria-label={t('Documents by department')}>
    <figcaption><div><strong>{t('Documents by department')}</strong><span>{t('Sample data')}</span></div><span className="chart-badge">DEMO</span></figcaption>
    <div className="chart-plot"><Suspense fallback={<span role="status">{t('Loading chart…')}</span>}>
      <DepartmentPlot data={data} label={t('Documents')}/>
    </Suspense></div>
    <details><summary>{t('Chart data')}</summary><table><thead><tr><th scope="col">{t('Department')}</th><th scope="col">{t('Documents')}</th></tr></thead><tbody>{data.map(row => <tr key={row.name}><th scope="row">{row.name}</th><td>{row.value}</td></tr>)}</tbody></table></details>
  </figure>
}
