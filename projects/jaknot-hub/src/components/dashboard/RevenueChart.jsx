import { useState } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import Card from '../common/Card';
import Segmented from '../common/Segmented';
import Skeleton from '../common/Skeleton';
import { useAsync } from '../../hooks/useAsync';
import { dashboardService } from '../../services';
import { formatRupiah, formatRupiahShort } from '../../utils/format';

const RANGES = [
  { value: '7d', label: '7D' },
  { value: '30d', label: '30D' },
  { value: '90d', label: '90D' },
];
const BLUE = '#004ac6';
const GREEN = '#006242';

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const revenue = payload.find((p) => p.dataKey === 'revenue')?.value;
  const profit = payload.find((p) => p.dataKey === 'profit')?.value;
  return (
    <div className="rounded bg-on-surface px-2.5 py-1.5 text-right shadow-md">
      <p className="font-label-sm text-[10px] text-inverse-on-surface/80">{label}</p>
      <p className="font-currency-tabular text-currency-tabular font-bold text-inverse-on-surface">{formatRupiah(revenue)}</p>
      <p className="font-label-sm text-[10px] font-semibold text-tertiary-fixed">Profit: {formatRupiah(profit)}</p>
    </div>
  );
}

/** X-axis tick that highlights the latest period. */
function Tick({ x, y, payload, index, count }) {
  const last = index === count - 1;
  return (
    <text x={x} y={y + 12} textAnchor="middle" fontSize={10} fontWeight={last ? 700 : 400} fill={last ? BLUE : '#434655'} fontFamily="JetBrains Mono, monospace">
      {payload.value}
    </text>
  );
}

export default function RevenueChart() {
  const [range, setRange] = useState('7d');
  const { data, loading } = useAsync(() => dashboardService.getChart(range), [range]);
  const latest = data?.[data.length - 1];
  const totalRevenue = data?.reduce((s, d) => s + d.revenue, 0) ?? 0;
  const totalProfit = data?.reduce((s, d) => s + d.profit, 0) ?? 0;

  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-headline-md text-headline-md font-semibold text-on-surface">Revenue Performance</h2>
          <p className="font-body-sm text-body-sm text-on-surface-variant">Sales &amp; estimated net profit trajectories</p>
        </div>
        <Segmented options={RANGES} value={range} onChange={setRange} size="sm" ariaLabel="Chart range" />
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded" style={{ background: BLUE }} />
          <span className="font-label-sm text-label-sm text-on-surface-variant">Revenue:</span>
          <span className="font-currency-tabular text-label-sm font-semibold text-on-surface">{formatRupiahShort(totalRevenue)}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded" style={{ background: GREEN }} />
          <span className="font-label-sm text-label-sm text-on-surface-variant">Net Profit:</span>
          <span className="font-currency-tabular text-label-sm font-semibold text-on-surface">{formatRupiahShort(totalProfit)}</span>
        </div>
        {latest && (
          <span className="font-label-sm text-[10px] text-outline">Period total, last point {latest.label}</span>
        )}
      </div>

      <div className="h-48 w-full">
        {loading || !data ? (
          <Skeleton className="h-full w-full" />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 12, left: 12, bottom: 0 }}>
              <defs>
                <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={BLUE} stopOpacity={0.28} />
                  <stop offset="100%" stopColor={BLUE} stopOpacity={0} />
                </linearGradient>
                <linearGradient id="profitGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={GREEN} stopOpacity={0.22} />
                  <stop offset="100%" stopColor={GREEN} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="#dce9ff" strokeDasharray="3 3" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} interval={0} tick={<Tick count={data.length} />} />
              <Tooltip content={<ChartTooltip />} cursor={{ stroke: BLUE, strokeDasharray: '2 2', strokeWidth: 1.5 }} />
              <Area type="monotone" dataKey="revenue" stroke={BLUE} strokeWidth={2.5} fill="url(#revGrad)" dot={{ r: 3, fill: '#fff', stroke: BLUE, strokeWidth: 2 }} activeDot={{ r: 5, fill: BLUE, stroke: '#fff', strokeWidth: 2 }} />
              <Area type="monotone" dataKey="profit" stroke={GREEN} strokeWidth={2} fill="url(#profitGrad)" dot={false} activeDot={{ r: 4, fill: GREEN, stroke: '#fff', strokeWidth: 2 }} />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </Card>
  );
}
