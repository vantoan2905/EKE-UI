import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

export default function DepartmentPlot({ data, label }: {
  data: { name: string; value: number }[]
  label: string
}) {
  const tick = { fontSize: 11, fill: '#7b8796' }
  return <ResponsiveContainer width="100%" height="100%">
    <BarChart data={data} margin={{ top: 12, right: 8, bottom: 0, left: -24 }}>
      <CartesianGrid vertical={false} stroke="#f1e5dc" strokeDasharray="3 4"/>
      <XAxis dataKey="name" tickLine={false} axisLine={false} tick={tick} interval={0}/>
      <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={tick}/>
      <Tooltip cursor={{ fill: '#f9e8dc' }} formatter={value => [value, label]}
        contentStyle={{ border: '1px solid #e7ecf3', borderRadius: 10, fontSize: 12, boxShadow: '0 8px 24px #2439501a' }}/>
      <Bar dataKey="value" fill="#cd6226" radius={[6, 6, 0, 0]} maxBarSize={44}/>
    </BarChart>
  </ResponsiveContainer>
}
