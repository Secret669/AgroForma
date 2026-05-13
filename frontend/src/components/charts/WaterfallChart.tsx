import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

interface WaterfallItem {
  name: string
  value: number
  isPositive: boolean
}

interface WaterfallChartProps {
  gm: number
  gm1: number
  gm2: number
  gm3: number
  profit: number
}

function fmt(v: number) {
  return new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 0 }).format(v) + ' грн'
}

export function WaterfallChart({ gm, gm1, gm2, gm3, profit }: WaterfallChartProps) {
  const data: WaterfallItem[] = [
    { name: 'МД', value: gm, isPositive: gm >= 0 },
    { name: 'МД-І\n(мінус праця)', value: gm1, isPositive: gm1 >= 0 },
    { name: 'МД-ІІ\n(мінус амортизація)', value: gm2, isPositive: gm2 >= 0 },
    { name: 'МД-ІІІ\n(мінус оренда)', value: gm3, isPositive: gm3 >= 0 },
    { name: 'Прибуток\n(мінус податок)', value: profit, isPositive: profit >= 0 },
  ]

  return (
    <div className="w-full">
      <h3 className="text-h4 font-semibold text-neutral-800 mb-4">Каскад маржинального доходу</h3>
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={data} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="name" tick={{ fontSize: 12 }} />
          <YAxis tickFormatter={(v: number) => new Intl.NumberFormat('uk-UA', { notation: 'compact' }).format(v)} />
          <Tooltip formatter={(v: number) => fmt(v)} />
          <Bar dataKey="value" radius={[4, 4, 0, 0]}>
            {data.map((entry, idx) => (
              <Cell
                key={idx}
                fill={
                  idx === data.length - 1
                    ? entry.isPositive ? '#D4A017' : '#ef4444'
                    : entry.isPositive ? '#2D6A2D' : '#ef4444'
                }
              />
            ))}
            <LabelList dataKey="value" position="top" formatter={(v: number) => fmt(v)} style={{ fontSize: 11 }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
