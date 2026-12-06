import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { TranslationKey } from '../lib/i18n'

const rows: { department: TranslationKey; value: number }[] = [
  { department: 'Engineering', value: 24 }, { department: 'Finance', value: 16 },
  { department: 'Operations', value: 19 }, { department: 'Security', value: 11 },
]

export function DemoChartView({ t }: { t: (key: TranslationKey) => string }) {
  const data = rows.map(row => ({ name: t(row.department), value: row.value }))
  return <figure className="demo-chart" aria-label={t('Documents by department')}>
    <figcaption><div><strong>{t('Documents by department')}</strong><span>{t('Sample data')}</span></div><span className="chart-badge">DEMO</span></figcaption>
    <div className="chart-plot"><ResponsiveContainer width="100%" height="100%"><BarChart data={data} margin={{ top: 12, right: 8, bottom: 0, left: -24 }}>
      <CartesianGrid vertical={false} stroke="#e9edf3" strokeDasharray="3 4"/><XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#7b8796' }} interval={0}/><YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#7b8796' }}/><Tooltip cursor={{ fill: '#e9f0fc' }} formatter={(value) => [value, t('Documents')]} contentStyle={{ border: '1px solid #e7ecf3', borderRadius: 10, fontSize: 12, boxShadow: '0 8px 24px #2439501a' }}/><Bar dataKey="value" fill="#6b9ee8" radius={[6, 6, 0, 0]} maxBarSize={44}/>
    </BarChart></ResponsiveContainer></div>
    <details><summary>{t('Chart data')}</summary><table><thead><tr><th scope="col">{t('Department')}</th><th scope="col">{t('Documents')}</th></tr></thead><tbody>{data.map(row => <tr key={row.name}><th scope="row">{row.name}</th><td>{row.value}</td></tr>)}</tbody></table></details>
  </figure>
}
