import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Banknote,
  Wallet,
  TrendingUp,
  Users,
  ArrowUpRight,
  ArrowDownRight,
  Coins,
  Receipt,
  Landmark,
  Scale,
  Info,
  Lock,
  CalendarDays,
} from 'lucide-react';
import { api } from '../lib/api';
import { PKR, num, pct, fmtDateShort } from '../lib/format';
import { useMonths } from '../contexts/MonthContext';
import { Card, CardHeader, Spinner, ErrorBanner, Badge, Row } from '../components/ui';
import { ComboChart, Donut, BarList, Sparkline } from '../components/charts';

function Kpi({
  label,
  value,
  sub,
  icon,
  accent = '#f9a93c',
  trend,
}: {
  label: string;
  value: string;
  sub?: string;
  icon: React.ReactNode;
  accent?: string;
  trend?: number[];
}) {
  return (
    <Card className="relative overflow-hidden">
      <div
        className="absolute -right-8 -top-10 h-24 w-24 rounded-full opacity-20 blur-2xl"
        style={{ background: accent }}
      />
      <div className="flex items-start justify-between gap-2">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-bone-500">{label}</p>
        <span style={{ color: accent }}>{icon}</span>
      </div>
      <p className="num mt-3 text-2xl font-semibold text-bone-50 sm:text-[26px]">{value}</p>
      <div className="mt-2 flex items-center justify-between gap-2">
        {sub ? <p className="text-[11px] text-bone-500">{sub}</p> : <span />}
        {trend && trend.length > 1 ? <Sparkline values={trend} color={accent} /> : null}
      </div>
    </Card>
  );
}

export default function Dashboard() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { active, activeMonth, isClosed, loading: monthsLoading } = useMonths();

  const load = useCallback(async () => {
    if (!active) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const d = await api.get(`/api/dashboard?month=${active}`);
      setData(d);
    } catch (e: any) {
      setError(e.message || 'Could not load the dashboard');
    } finally {
      setLoading(false);
    }
  }, [active]);

  useEffect(() => {
    load();
  }, [load]);

  const salesSeries = useMemo(
    () => (data ? data.daily.filter((d: any) => d.sales || d.expense).map((d: any) => d.sales) : []),
    [data],
  );

  const chartDays = useMemo(
    () => (data ? data.daily.filter((d: any) => d.sales || d.expense) : []),
    [data],
  );

  if (loading || monthsLoading) return <Spinner label="Building the closing dashboard" />;
  if (error) return <ErrorBanner message={error} onRetry={load} />;
  if (!data) return null;

  const k = data.kpis;
  const rec = data.receivables;
  const pay = data.payables;

  return (
    <div className="space-y-5">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-3xl border border-coal-750/70">
        <img
          src="/images/chicken.jpg"
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-30"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-coal-950 via-coal-950/85 to-coal-950/40" />
        <div className="relative flex flex-wrap items-end justify-between gap-4 p-6 sm:p-8">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-fried-400">
              Executive Closing Dashboard
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-bone-50 sm:text-3xl">
              Fried-Chicks Kot Momin
            </h2>
            <p className="mt-1 text-xs text-bone-400">
              Fast Food &amp; Family Restaurant · {activeMonth?.label || 'All periods'} · closing position
              recomputed live from the daily ledger
            </p>
          </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="fried">
            <Banknote size={11} /> {num(k.total_sales)} sales
          </Badge>
          <Badge tone="jade">
            <Scale size={11} /> {pay.coverage.toFixed(2)}x coverage
          </Badge>
          <Link
            to="/closing"
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-fried-400 to-fried-600 px-3.5 py-2 text-xs font-semibold text-coal-950 transition hover:from-fried-300"
          >
            Open daily closing <ArrowUpRight size={14} />
          </Link>
        </div>
        </div>
      </div>

      {isClosed ? (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-coal-700 bg-coal-900/70 px-4 py-3 text-xs text-bone-400">
          <Lock size={14} className="text-bone-500" />
          <span className="flex-1">
            <span className="font-medium text-bone-200">{activeMonth?.label}</span> is closed and locked for
            editing. The figures below are final — switch periods from the header or open the next one to keep
            recording.
          </span>
        </div>
      ) : null}

      {chartDays.length === 0 ? (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-coal-700 bg-coal-900/70 px-4 py-3 text-xs text-bone-400">
          <CalendarDays size={14} className="text-bone-500" />
          <span className="flex-1">
            <span className="font-medium text-bone-200">{activeMonth?.label}</span> has no closing data yet —
            the figures fill in as each day is saved.
          </span>
          <Link
            to="/closing"
            className="rounded-lg border border-coal-700 bg-coal-850 px-3 py-1.5 text-[11px] font-medium text-fried-300 transition hover:border-fried-500/50"
          >
            Open daily closing
          </Link>
        </div>
      ) : null}

      {/* KPI row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          label="Total Monthly Sales"
          value={PKR(k.total_sales)}
          sub={`${data.daily.length} trading days · ${PKR(k.total_online)} collected online`}
          icon={<Banknote size={18} />}
          accent="#f9a93c"
          trend={salesSeries}
        />
        <Kpi
          label="Total Expenses"
          value={PKR(k.total_expenses)}
          sub={`Operating cost ${PKR(k.operating_cost)} · ${pct(k.cost_ratio)} of sales`}
          icon={<Wallet size={18} />}
          accent="#e2542b"
          trend={data.daily.map((d: any) => d.expense)}
        />
        <Kpi
          label="Net Operating Profit"
          value={PKR(k.net_profit)}
          sub={`Margin ${pct(k.margin)} · sales less operating cost`}
          icon={<TrendingUp size={18} />}
          accent="#3ddc97"
          trend={data.daily.map((d: any) => d.profit)}
        />
        <Kpi
          label="Total Salaries"
          value={PKR(k.total_salaries)}
          sub={`${data.staff.headcount} staff on the attendance sheet`}
          icon={<Users size={18} />}
          accent="#a78bfa"
        />
      </div>

      {/* Receivables / Payables / Working capital */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader
            title="Customer Receivables"
            subtitle="Assets — money owed to the restaurant"
            icon={<Coins size={15} />}
          />
          <p className="num text-2xl font-semibold text-bone-50">{PKR(rec.total)}</p>
          <div className="mt-3 space-y-0.5">
            <Row label="Active customer accounts" value={rec.active_accounts} />
            <Row label="Accounts with a positive balance" value={`${rec.positive_accounts} (${pct(rec.positive_pct)})`} />
            <Row label="Monthly credit sales given" value={PKR(rec.monthly_credit_sales)} />
            <Row label="Net credit exposure" value={PKR(rec.net_exposure)} tone="jade" />
          </div>
          {rec.top ? (
            <div className="mt-3 rounded-xl border border-coal-800 bg-coal-850/60 p-3">
              <p className="text-[10px] uppercase tracking-[0.14em] text-bone-600">Top debtor</p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-bone-100">{rec.top.name}</p>
                  <p className="text-[11px] text-bone-500">{rec.top.code}</p>
                </div>
                <div className="text-right">
                  <p className="num text-sm text-fried-400">{PKR(rec.top.amount)}</p>
                  <p className="text-[10px] text-bone-600">{pct(rec.top.pct)} of book</p>
                </div>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-coal-850">
                <div className="h-full rounded-full bg-fried-500" style={{ width: `${rec.top.pct * 100}%` }} />
              </div>
            </div>
          ) : null}
          <Link
            to="/customers"
            className="mt-3 inline-flex items-center gap-1 text-[11px] text-bone-500 transition hover:text-fried-400"
          >
            Open customer ledger <ArrowUpRight size={12} />
          </Link>
        </Card>

        <Card>
          <CardHeader
            title="Vendor Payables"
            subtitle="Liabilities — money owed to suppliers"
            icon={<Landmark size={15} />}
          />
          <p className="num text-2xl font-semibold text-bone-50">{PKR(pay.total)}</p>
          <div className="mt-3 space-y-0.5">
            <Row label="Active vendor accounts" value={pay.active_accounts} />
            <Row label="Accounts in credit (payable)" value={`${pay.negative_accounts} (${pct(pay.negative_pct)})`} />
            <Row label="Liquidity status" value={pay.liquidity_status} tone={pay.liquidity_status === 'Asset Surplus' ? 'jade' : 'ember'} />
            <Row label="Receivables ÷ Payables" value={`${pay.coverage.toFixed(2)}x`} />
          </div>
          {pay.top ? (
            <div className="mt-3 rounded-xl border border-coal-800 bg-coal-850/60 p-3">
              <p className="text-[10px] uppercase tracking-[0.14em] text-bone-600">Top vendor</p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-bone-100">{pay.top.name}</p>
                  <p className="text-[11px] text-bone-500">
                    {pay.top.code} · {pay.top.category}
                  </p>
                </div>
                <div className="text-right">
                  <p className="num text-sm text-ember-400">{PKR(pay.top.amount)}</p>
                  <p className="text-[10px] text-bone-600">{pct(pay.top.pct)} of book</p>
                </div>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-coal-850">
                <div className="h-full rounded-full bg-ember-500" style={{ width: `${pay.top.pct * 100}%` }} />
              </div>
            </div>
          ) : null}
          <Link
            to="/vendors"
            className="mt-3 inline-flex items-center gap-1 text-[11px] text-bone-500 transition hover:text-fried-400"
          >
            Open vendor ledger <ArrowUpRight size={12} />
          </Link>
        </Card>

        <Card>
          <CardHeader
            title="Working Capital"
            subtitle="Receivables less payables"
            icon={<Scale size={15} />}
          />
          <p
            className={`num text-2xl font-semibold ${
              pay.working_capital >= 0 ? 'text-jade-400' : 'text-ember-400'
            }`}
          >
            {pay.working_capital >= 0 ? '+' : '-'}
            {PKR(Math.abs(pay.working_capital))}
          </p>
          <div className="mt-4">
            <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.14em] text-bone-600">
              <span>Payables</span>
              <span>Receivables</span>
            </div>
            <div className="mt-1.5 flex h-3 w-full overflow-hidden rounded-full bg-coal-850">
              <div
                className="h-full bg-ember-500"
                style={{ width: `${Math.min(pay.total ? (pay.total / Math.max(pay.total + rec.total, 1)) * 100 : 50, 100)}%` }}
              />
              <div
                className="h-full bg-jade-500"
                style={{ width: `${Math.min(rec.total ? (rec.total / Math.max(pay.total + rec.total, 1)) * 100 : 50, 100)}%` }}
              />
            </div>
          </div>
          <div className="mt-4 space-y-0.5">
            <Row label="Month-end expected cash" value={PKR(pay.month_end_cash)} />
            <Row
              label="Cash variance (Extra / Short)"
              value={PKR(pay.cash_variance, { sign: true })}
              tone={pay.cash_variance >= 0 ? 'jade' : 'ember'}
            />
            <Row label="Working capital ratio" value={pct(pay.working_capital_pct)} />
            <Row label="Cash received from customers" value={PKR(k.received_from_customers)} />
            <Row label="Discounts given" value={PKR(k.discount)} />
          </div>
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-coal-800 bg-coal-850/50 p-3 text-[11px] text-bone-500">
            <Info size={13} className="mt-0.5 shrink-0 text-fried-400" />
            <span>
              Coverage of <span className="num text-bone-200">{pay.coverage.toFixed(2)}x</span> — every PKR 1 owed to
              suppliers is covered by PKR {pay.coverage.toFixed(2)} of customer receivables.
            </span>
          </div>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Daily Sales vs Expenses"
            subtitle="Bars: computer sale & operating cost · dashed line: net operating profit"
            icon={<TrendingUp size={15} />}
          />
          <ComboChart
            data={chartDays.map((d: any) => ({
              label: fmtDateShort(d.date),
              sales: d.sales,
              expense: d.expense,
              profit: d.profit,
            }))}
          />
          <div className="mt-2 flex flex-wrap items-center gap-4 text-[11px] text-bone-500">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm bg-fried-400" /> Computer sale
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm bg-ember-500" /> Total expanse
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded-sm bg-jade-400" /> Net operating profit
            </span>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Payment Channels"
            subtitle="Collections mix for the month"
            icon={<Receipt size={15} />}
          />
          <div className="flex flex-col items-center gap-4 sm:flex-row xl:flex-col">
            <Donut
              segments={data.payment_channels.map((c: any) => ({
                label: c.label,
                value: c.amount,
                color: c.color,
              }))}
              centerValue={PKR(k.total_sales, { compact: true })}
              centerLabel="tracked collections"
            />
            <div className="w-full flex-1 space-y-2">
              {data.payment_channels.map((c: any) => (
                <div key={c.label} className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: c.color }} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-xs text-bone-300">{c.label}</span>
                      <span className="num shrink-0 text-[11px] text-bone-400">{pct(c.share)}</span>
                    </div>
                    <div className="mt-1 h-1 overflow-hidden rounded-full bg-coal-850">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${Math.max(c.share * 100, 1)}%`, background: c.color }}
                      />
                    </div>
                  </div>
                </div>
              ))}
              <div className="flex items-center justify-between border-t border-coal-850 pt-2 text-xs">
                <span className="text-bone-500">Total tracked</span>
                <span className="num text-bone-100">
                  {PKR(data.payment_channels.reduce((s: number, c: any) => s + c.amount, 0))}
                </span>
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* Expense categories + latest closings */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader
            title="Expense & Cash Flow"
            subtitle="Share of monthly revenue by category"
            icon={<Wallet size={15} />}
          />
          <BarList
            items={data.expense_categories.map((c: any) => ({
              label: c.label,
              value: c.amount,
              pct: c.pct,
              color: c.color,
              meta: PKR(c.amount),
            }))}
          />
        </Card>

        <Card>
          <CardHeader
            title="Latest Closings"
            subtitle="Most recent days from the closing sheet"
            icon={<CalendarRangeIcon />}
            action={
              <Link to="/closing" className="text-[11px] text-fried-400 hover:text-fried-300">
                View all
              </Link>
            }
          />
          <div className="overflow-x-auto scroll-thin">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-coal-800 text-[10px] uppercase tracking-[0.12em] text-bone-600">
                  <th className="py-2 pr-3 font-medium">Date</th>
                  <th className="py-2 pr-3 text-right font-medium">Computer sale</th>
                  <th className="py-2 pr-3 text-right font-medium">Total expanse</th>
                  <th className="py-2 pr-3 text-right font-medium">Expected cash</th>
                  <th className="py-2 text-right font-medium">Extra</th>
                </tr>
              </thead>
              <tbody>
                {[...chartDays]
                  .reverse()
                  .slice(0, 8)
                  .map((d: any) => (
                    <tr key={d.date} className="border-b border-coal-850/70 last:border-0">
                      <td className="py-2 pr-3 text-bone-300">{fmtDateShort(d.date)}</td>
                      <td className="num py-2 pr-3 text-right text-bone-100">{num(d.sales)}</td>
                      <td className="num py-2 pr-3 text-right text-ember-400/90">{num(d.expense)}</td>
                      <td className="num py-2 pr-3 text-right text-bone-200">{num(d.expected)}</td>
                      <td
                        className={`num py-2 text-right ${
                          d.variance >= 0 ? 'text-jade-400' : 'text-ember-400'
                        }`}
                      >
                        {num(d.variance)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-coal-800 bg-coal-850/50 p-3 text-[11px] text-bone-500">
            <Info size={13} className="mt-0.5 shrink-0 text-fried-400" />
            <span>
              Ported workbook logic: Cash Sale = Cash − Float Cash + After Closing · Total Expance = Salaries +
              Other Expanse + Paid to Vendor · Expected Closing Cash = Cash Sale + Online + Advance + Credit +
              Returns + Expenses + Receipts + After 12 · Extra = Computer Sale − Expected Closing Cash.
            </span>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MiniStat icon={<ArrowUpRight size={14} />} label="Credit sales issued" value={PKR(k.credit_sales)} tone="fried" />
        <MiniStat icon={<ArrowDownRight size={14} />} label="Receipts collected" value={PKR(k.credit_receipts)} tone="jade" />
        <MiniStat icon={<Banknote size={14} />} label="Advances received" value={PKR(k.advance_received)} tone="sky" />
      </div>
    </div>
  );
}

function CalendarRangeIcon() {
  return <Receipt size={15} />;
}

function MiniStat({
  icon,
  label,
  value,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  tone: 'fried' | 'jade' | 'sky';
}) {
  const colors: Record<string, string> = {
    fried: 'text-fried-400 border-fried-500/25 bg-fried-500/10',
    jade: 'text-jade-400 border-jade-500/25 bg-jade-500/10',
    sky: 'text-sky-300 border-sky-500/25 bg-sky-500/10',
  };
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-coal-750/70 bg-coal-900/70 px-4 py-3">
      <span className={`grid h-9 w-9 place-items-center rounded-xl border ${colors[tone]}`}>{icon}</span>
      <div>
        <p className="text-[10px] uppercase tracking-[0.14em] text-bone-600">{label}</p>
        <p className="num text-sm font-semibold text-bone-100">{value}</p>
      </div>
    </div>
  );
}
