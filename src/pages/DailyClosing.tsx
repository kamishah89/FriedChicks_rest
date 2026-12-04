import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  Coins,
  Calculator,
  Save,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Wallet,
  Receipt,
  Lock,
} from 'lucide-react';
import { api } from '../lib/api';
import { PKR, num, fmtDate, weekday } from '../lib/format';
import { useMonths } from '../contexts/MonthContext';
import {
  Card,
  CardHeader,
  Button,
  Field,
  NumberInput,
  TextInput,
  Select,
  Spinner,
  ErrorBanner,
  Badge,
} from '../components/ui';

const DENOMS = [
  { key: 'd10', label: 'Rs. 10', value: 10 },
  { key: 'd50', label: 'Rs. 50', value: 50 },
  { key: 'd100', label: 'Rs. 100', value: 100 },
  { key: 'd500', label: 'Rs. 500', value: 500 },
  { key: 'd1000', label: 'Rs. 1,000', value: 1000 },
  { key: 'd5000', label: 'Rs. 5,000', value: 5000 },
];

const FORM_FIELDS = [
  { key: 'computer_sale', label: 'Computer Sale', hint: 'POS total for the day' },
  { key: 'float_cash', label: 'Float Cash', hint: 'Cash left in the drawer' },
  { key: 'jazz_cash', label: 'Jazz Cash', hint: 'Mobile wallet' },
  { key: 'easy_paisa', label: 'Easy Paisa', hint: 'Mobile wallet' },
  { key: 'bank', label: 'Bank', hint: 'Bank transfer / deposit' },
  { key: 'card_swipe', label: 'Card Swipe', hint: 'POS terminal' },
  { key: 'advance_received', label: 'Advance Receiving', hint: 'Customer pre-payments' },
  { key: 'credit_receipts', label: 'Credit Receipts (In)', hint: 'Cash recovered from debts' },
  { key: 'after_closing', label: 'AFTER CLOSING', hint: 'Till counted after close' },
  { key: 'after_12', label: 'AFTER 12', hint: 'Late night till' },
  { key: 'credit_to_customer', label: 'Credit to Customer', hint: 'Credit sales issued' },
  { key: 'sale_return', label: 'Sale Return', hint: 'Refunds' },
  { key: 'discount', label: 'Discount', hint: 'Concessions given' },
  { key: 'other_expense', label: 'Other Expanse', hint: 'Store ops & utilities' },
  { key: 'paid_to_vendor', label: 'Paid to Vendor', hint: 'Cash paid to suppliers' },
] as const;

type FormState = Record<string, number>;

export default function DailyClosing() {
  const [rows, setRows] = useState<any[]>([]);
  const [totals, setTotals] = useState<any>({});
  const [notes, setNotes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<string>('');
  const [form, setForm] = useState<FormState>({});
  const [note, setNote] = useState<FormState>({});
  const [status, setStatus] = useState('Open');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const { active, activeMonth, isClosed, loading: monthsLoading } = useMonths();

  const load = useCallback(async () => {
    if (!active) {
      setLoading(false);
      return;
    }
    setError('');
    try {
      const d = await api.get(`/api/daily-closing?month=${active}`);
      setRows(d.rows || []);
      setTotals(d.totals || {});
      setNotes(d.notes || []);
      setSelected((prev) => {
        const keep = (d.rows || []).some((r: any) => r.date === prev);
        return keep ? prev : d.rows?.[0]?.date || '';
      });
    } catch (e: any) {
      setError(e.message || 'Could not load the closing sheet');
    } finally {
      setLoading(false);
    }
  }, [active]);

  useEffect(() => {
    load();
  }, [load]);

  const row = useMemo(() => rows.find((r) => r.date === selected) || null, [rows, selected]);
  const noteRow = useMemo(() => notes.find((n) => n.date === selected) || null, [notes, selected]);

  useEffect(() => {
    if (!row) return;
    const f: FormState = {};
    for (const fld of FORM_FIELDS) f[fld.key] = Number(row[fld.key]) || 0;
    setForm(f);
    setStatus(row.status || 'Open');
    const n: FormState = {};
    for (const d of DENOMS) n[d.key] = Number(noteRow?.[d.key]) || 0;
    setNote(n);
  }, [row, noteRow]);

  const cash = useMemo(() => DENOMS.reduce((s, d) => s + (note[d.key] || 0) * d.value, 0), [note]);
  const cashSale = cash - (form.float_cash || 0) + (form.after_closing || 0);
  const totalOnline =
    (form.jazz_cash || 0) + (form.easy_paisa || 0) + (form.bank || 0) + (form.card_swipe || 0);
  const salaries = row?.salaries || 0;
  const totalExpense = salaries + (form.other_expense || 0) + (form.paid_to_vendor || 0);
  const expectedClosing =
    cashSale +
    totalOnline +
    (form.advance_received || 0) +
    (form.credit_to_customer || 0) +
    (form.sale_return || 0) +
    totalExpense +
    (form.credit_receipts || 0) +
    (form.after_12 || 0);
  const variance = (form.computer_sale || 0) - expectedClosing;

  const setF = (key: string, v: number) => {
    setForm((prev) => ({ ...prev, [key]: v }));
    setSaved(false);
  };
  const setN = (key: string, v: number) => {
    setNote((prev) => ({ ...prev, [key]: v }));
    setSaved(false);
  };

  const save = async () => {
    if (!selected) return;
    if (isClosed) {
      setError('This period is closed. Reopen it from the period menu to make changes.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await api.put('/api/daily-closing', {
        id: row?.id,
        date: selected,
        status,
        ...FORM_FIELDS.reduce((acc, f) => ({ ...acc, [f.key]: form[f.key] ?? 0 }), {}),
      });
      await api.put('/api/note-counts', { date: selected, ...note });
      await load();
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2500);
    } catch (e: any) {
      setError(e.message || 'Could not save the closing');
    } finally {
      setSaving(false);
    }
  };

  if (loading || monthsLoading) return <Spinner label="Loading the daily closing sheet" />;
  if (error && !rows.length) return <ErrorBanner message={error} onRetry={load} />;

  const periodLabel = activeMonth?.label || 'Closing period';

  return (
    <div className="space-y-5">
      {/* Month strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <Strip label="Monthly sales" value={PKR(totals.computer_sale)} accent="text-fried-400" />
        <Strip label="Cash sale" value={PKR(totals.cash_sale)} accent="text-bone-100" />
        <Strip label="Total online" value={PKR(totals.total_online)} accent="text-sky-300" />
        <Strip label="Total expanse" value={PKR(totals.total_expense)} accent="text-ember-400" />
        <Strip label="Expected cash" value={PKR(totals.expected_closing)} accent="text-bone-100" />
        <Strip
          label="Extra / (Short)"
          value={PKR(totals.variance, { sign: true })}
          accent={(totals.variance || 0) >= 0 ? 'text-jade-400' : 'text-ember-400'}
        />
      </div>

      {error ? <ErrorBanner message={error} onRetry={load} /> : null}

      {isClosed ? (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-coal-700 bg-coal-900/70 px-4 py-3 text-xs text-bone-400">
          <Lock size={14} className="shrink-0 text-bone-500" />
          <span className="flex-1">
            <span className="font-medium text-bone-200">{periodLabel}</span> is closed — the sheet, note counts
            and attendance are locked. Reopen it from the period menu to edit.
          </span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        {/* Closing form */}
        <div className="space-y-4">
          <Card>
            <CardHeader
              title={`Closing Sheet · ${fmtDate(selected)}`}
              subtitle={
                selected
                  ? `${weekday(selected)} · ${periodLabel}${isClosed ? ' · closed' : ' — figures auto-calculate as you type'}`
                  : 'Select a day'
              }
              icon={<Receipt size={15} />}
              action={
                <div className="flex items-center gap-2">
                  {saved ? (
                    <span className="flex items-center gap-1 text-[11px] text-jade-400">
                      <CheckCircle2 size={13} /> Saved
                    </span>
                  ) : null}
                  <Button size="sm" onClick={save} disabled={saving || !selected || isClosed}>
                    {saving ? <RefreshCw size={13} className="animate-spin" /> : <Save size={13} />}
                    Save Closing
                  </Button>
                </div>
              }
            />

            {/* Date rail */}
            <div className="mb-5 flex gap-1.5 overflow-x-auto pb-1 scroll-thin">
              {rows.map((r) => {
                const active = r.date === selected;
                return (
                  <button
                    key={r.date}
                    onClick={() => setSelected(r.date)}
                    className={`shrink-0 rounded-xl border px-3 py-2 text-center transition ${
                      active
                        ? 'border-fried-500/60 bg-fried-500/15 text-fried-300'
                        : 'border-coal-800 bg-coal-850/60 text-bone-500 hover:border-coal-700 hover:text-bone-200'
                    }`}
                  >
                    <span className="block text-[10px] uppercase tracking-[0.12em]">
                      {fmtDate(r.date).slice(3, 6)}
                    </span>
                    <span className="num block text-sm font-semibold">{String(r.date).slice(8, 10)}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {FORM_FIELDS.map((f) => (
                <Field key={f.key} label={f.label} hint={f.hint}>
                  <NumberInput value={form[f.key] ?? 0} onChange={(v) => setF(f.key, v)} disabled={isClosed} />
                </Field>
              ))}
              <Field label="Status" hint="Closing state of the day">
                <Select
                  value={status}
                  disabled={isClosed}
                  onChange={(v) => {
                    setStatus(v);
                    setSaved(false);
                  }}
                  options={[
                    { value: 'Open', label: 'Open' },
                    { value: 'Closed', label: 'Closed' },
                    { value: 'Panding', label: 'Panding' },
                  ]}
                />
              </Field>
            </div>
          </Card>

          {/* Month table */}
          <Card padded={false}>
            <div className="px-5 pt-5">
              <CardHeader
                title={`${periodLabel} Closing Ledger`}
                subtitle="Every field is recalculated from the live ledger"
                icon={<Receipt size={15} />}
              />
            </div>
            <div className="overflow-x-auto scroll-thin">
              <table className="w-full min-w-[1180px] text-left text-[11px]">
                <thead>
                  <tr className="border-y border-coal-800 bg-coal-850/40 text-[9px] uppercase tracking-[0.1em] text-bone-600">
                    <th className="sticky left-0 z-10 bg-coal-900 px-3 py-2 font-medium">Date</th>
                    <th className="px-3 py-2 text-right font-medium">Computer sale</th>
                    <th className="px-3 py-2 text-right font-medium">Cash</th>
                    <th className="px-3 py-2 text-right font-medium">Cash sale</th>
                    <th className="px-3 py-2 text-right font-medium">Online</th>
                    <th className="px-3 py-2 text-right font-medium">Credit→cust</th>
                    <th className="px-3 py-2 text-right font-medium">Other exp</th>
                    <th className="px-3 py-2 text-right font-medium">Paid vendor</th>
                    <th className="px-3 py-2 text-right font-medium">Salaries</th>
                    <th className="px-3 py-2 text-right font-medium">Total exp</th>
                    <th className="px-3 py-2 text-right font-medium">Expected cash</th>
                    <th className="px-3 py-2 text-right font-medium">Extra</th>
                    <th className="px-3 py-2 text-right font-medium">Received</th>
                    <th className="px-3 py-2 text-right font-medium">Payment</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr
                      key={r.id}
                      onClick={() => setSelected(r.date)}
                      className={`cursor-pointer border-b border-coal-850/70 transition hover:bg-coal-850/50 ${
                        r.date === selected ? 'bg-fried-500/5' : ''
                      }`}
                    >
                      <td className="sticky left-0 z-10 bg-coal-900 px-3 py-2 text-bone-300">
                        {fmtDate(r.date)}
                      </td>
                      <td className="num px-3 py-2 text-right text-bone-100">{num(r.computer_sale)}</td>
                      <td className="num px-3 py-2 text-right text-bone-400">{num(r.cash)}</td>
                      <td className="num px-3 py-2 text-right text-bone-200">
                        {r.is_empty ? '—' : num(r.cash_sale)}
                      </td>
                      <td className="num px-3 py-2 text-right text-sky-300">{num(r.total_online)}</td>
                      <td className="num px-3 py-2 text-right text-fried-400">{num(r.credit_to_customer)}</td>
                      <td className="num px-3 py-2 text-right text-bone-400">{num(r.other_expense)}</td>
                      <td className="num px-3 py-2 text-right text-bone-400">{num(r.paid_to_vendor)}</td>
                      <td className="num px-3 py-2 text-right text-violet-300">{num(r.salaries)}</td>
                      <td className="num px-3 py-2 text-right text-ember-400">{num(r.total_expense)}</td>
                      <td className="num px-3 py-2 text-right text-bone-100">
                        {r.is_empty ? '—' : num(r.expected_closing)}
                      </td>
                      <td
                        className={`num px-3 py-2 text-right ${r.variance >= 0 ? 'text-jade-400' : 'text-ember-400'}`}
                      >
                        {r.is_empty ? '—' : num(r.variance)}
                      </td>
                      <td className="num px-3 py-2 text-right text-bone-400">{num(r.received_customer)}</td>
                      <td className="num px-3 py-2 text-right text-bone-400">{num(r.payment)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-coal-700 bg-coal-850/60 text-[10px] uppercase tracking-[0.1em] text-bone-500">
                    <td className="sticky left-0 z-10 bg-coal-850 px-3 py-2.5 font-semibold text-bone-300">Total</td>
                    <td className="num px-3 py-2.5 text-right text-fried-400">{num(totals.computer_sale)}</td>
                    <td className="num px-3 py-2.5 text-right">{num(totals.cash)}</td>
                    <td className="num px-3 py-2.5 text-right">{num(totals.cash_sale)}</td>
                    <td className="num px-3 py-2.5 text-right text-sky-300">{num(totals.total_online)}</td>
                    <td className="num px-3 py-2.5 text-right text-fried-400">{num(totals.credit_to_customer)}</td>
                    <td className="num px-3 py-2.5 text-right">{num(totals.other_expense)}</td>
                    <td className="num px-3 py-2.5 text-right">{num(totals.paid_to_vendor)}</td>
                    <td className="num px-3 py-2.5 text-right text-violet-300">{num(totals.salaries)}</td>
                    <td className="num px-3 py-2.5 text-right text-ember-400">{num(totals.total_expense)}</td>
                    <td className="num px-3 py-2.5 text-right text-bone-100">{num(totals.expected_closing)}</td>
                    <td
                      className={`num px-3 py-2.5 text-right ${(totals.variance || 0) >= 0 ? 'text-jade-400' : 'text-ember-400'}`}
                    >
                      {num(totals.variance)}
                    </td>
                    <td className="num px-3 py-2.5 text-right">{num(totals.received_customer)}</td>
                    <td className="num px-3 py-2.5 text-right">{num(totals.payment)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </Card>
        </div>

        {/* Right rail */}
        <div className="space-y-4">
          <Card>
            <CardHeader
              title="Note Count"
              subtitle={`Physical cash denominations · ${fmtDate(selected)}`}
              icon={<Coins size={15} />}
            />
            {isClosed ? (
              <p className="mb-3 rounded-xl border border-coal-800 bg-coal-850/60 px-3 py-2 text-[11px] text-bone-500">
                Locked — the period is closed.
              </p>
            ) : null}
            <div className="space-y-2">
              {DENOMS.map((d) => {
                const count = note[d.key] || 0;
                return (
                  <div
                    key={d.key}
                    className="flex items-center gap-2 rounded-xl border border-coal-800 bg-coal-850/50 px-2.5 py-2"
                  >
                    <span className="w-16 shrink-0 text-xs font-medium text-bone-300">{d.label}</span>
                    <div className="flex flex-1 items-center gap-1">
                      <button
                        onClick={() => setN(d.key, Math.max(0, count - 1))}
                        disabled={isClosed}
                        className="h-7 w-7 rounded-lg border border-coal-700 text-bone-400 transition hover:border-fried-500/60 hover:text-fried-400 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        −
                      </button>
                      <input
                        type="number"
                        value={count}
                        min={0}
                        disabled={isClosed}
                        onChange={(e) => setN(d.key, Math.max(0, Number(e.target.value) || 0))}
                        className="num w-full rounded-lg border border-coal-750 bg-coal-900 px-2 py-1 text-center text-sm text-bone-100 outline-none focus:border-fried-500/70 disabled:opacity-50"
                      />
                      <button
                        onClick={() => setN(d.key, count + 1)}
                        disabled={isClosed}
                        className="h-7 w-7 rounded-lg border border-coal-700 text-bone-400 transition hover:border-fried-500/60 hover:text-fried-400 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        +
                      </button>
                    </div>
                    <span className="num w-20 shrink-0 text-right text-xs text-bone-500">
                      {num(count * d.value)}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="mt-4 flex items-center justify-between rounded-xl border border-fried-500/25 bg-fried-500/10 px-3 py-2.5">
              <span className="text-[11px] uppercase tracking-[0.14em] text-fried-300">Total cash</span>
              <span className="num text-base font-semibold text-fried-300">{PKR(cash)}</span>
            </div>
          </Card>

          <Card>
            <CardHeader title="Closing Summary" subtitle="Live calculation for the selected day" icon={<Calculator size={15} />} />
            <div className="space-y-0.5">
              <SumRow label="Cash (from note count)" value={PKR(cash)} />
              <SumRow label="Cash Sale = Cash − Float + After Close" value={PKR(cashSale)} />
              <SumRow label="Total Online" value={PKR(totalOnline)} />
              <SumRow label="Salaries (from attendance)" value={PKR(salaries)} />
              <SumRow label="TOTAL EXPANSE" value={PKR(totalExpense)} accent="ember" />
              <SumRow label="Expected Closing Cash" value={PKR(expectedClosing)} accent="fried" />
              <SumRow
                label="Extra / (Short)"
                value={PKR(variance, { sign: true })}
                accent={(variance || 0) >= 0 ? 'jade' : 'ember'}
              />
              <SumRow label="Receiving Customer (auto)" value={PKR(row?.received_customer || 0)} />
              <SumRow label="PAYMENT (cash out)" value={PKR(row?.payment || 0)} />
            </div>
            {(variance || 0) < 0 ? (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-ember-500/25 bg-ember-500/10 px-3 py-2 text-[11px] text-ember-400">
                <AlertTriangle size={13} className="mt-0.5 shrink-0" />
                <span>Expected cash is short of the POS sale by {PKR(Math.abs(variance || 0))}.</span>
              </div>
            ) : (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-jade-500/25 bg-jade-500/10 px-3 py-2 text-[11px] text-jade-400">
                <CheckCircle2 size={13} className="mt-0.5 shrink-0" />
                <span>Till reconciles with the computer sale.</span>
              </div>
            )}
            <div className="mt-3 space-y-2 border-t border-coal-850 pt-3">
              <Button
                onClick={save}
                disabled={saving || !selected || isClosed}
                className="w-full"
                variant={saved ? 'subtle' : 'primary'}
              >
                {saving ? (
                  <RefreshCw size={13} className="animate-spin" />
                ) : saved ? (
                  <CheckCircle2 size={13} />
                ) : (
                  <Save size={13} />
                )}
                {saved ? 'Closing saved' : "Save this day's closing"}
              </Button>
              <p className="text-center text-[10px] text-bone-600">
                Saves the closing sheet and the note count for {fmtDate(selected)}
              </p>
            </div>
          </Card>

          <Card>
            <CardHeader title="Day Snapshot" subtitle="Linked ledgers" icon={<Wallet size={15} />} />
            <div className="space-y-0.5">
              <SumRow label="Credit receipts (manual)" value={PKR(form.credit_receipts)} />
              <SumRow label="Credit sales issued" value={PKR(form.credit_to_customer)} />
              <SumRow label="Advances received" value={PKR(form.advance_received)} />
              <SumRow label="Sale returns" value={PKR(form.sale_return)} />
              <SumRow label="Discounts given" value={PKR(form.discount)} />
              <SumRow label="Paid to vendors (cash)" value={PKR(form.paid_to_vendor)} />
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Badge tone={status === 'Closed' ? 'jade' : status === 'Panding' ? 'ember' : 'fried'}>
                {status}
              </Badge>
              {row?.last_activity ? null : null}
              <span className="text-[10px] text-bone-600">
                {row ? `Row #${row.id} · linked to staff & vendor ledgers` : ''}
              </span>
            </div>
          </Card>

          <Card className="no-print">
            <CardHeader title="Add a new day" subtitle="Extend the closing sheet" icon={<Banknote size={15} />} />
            {isClosed ? (
              <p className="text-xs text-bone-500">
                This period is closed. Open the next period to keep recording.
              </p>
            ) : (
              <NewDayForm
                period={active}
                existing={rows.map((r) => r.date)}
                onCreated={(d) => {
                  setSelected(d);
                  load();
                }}
              />
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

function Strip({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <div className="rounded-2xl border border-coal-750/70 bg-coal-900/70 px-4 py-3">
      <p className="text-[10px] uppercase tracking-[0.14em] text-bone-600">{label}</p>
      <p className={`num mt-1 text-base font-semibold ${accent}`}>{value}</p>
    </div>
  );
}

function SumRow({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: 'jade' | 'ember' | 'fried';
}) {
  const colors: Record<string, string> = {
    jade: 'text-jade-400',
    ember: 'text-ember-400',
    fried: 'text-fried-400',
  };
  return (
    <div className="flex items-center justify-between gap-3 border-b border-coal-850 py-1.5 last:border-0">
      <span className="text-[11px] text-bone-500">{label}</span>
      <span className={`num text-sm ${accent ? colors[accent] : 'text-bone-100'}`}>{value}</span>
    </div>
  );
}

function NewDayForm({
  existing,
  period,
  onCreated,
}: {
  existing: string[];
  period: string;
  onCreated: (date: string) => void;
}) {
  const [date, setDate] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async () => {
    if (!date) {
      setErr('Pick a date');
      return;
    }
    if (period && !date.startsWith(period)) {
      setErr(`The date must fall inside ${period}`);
      return;
    }
    if (existing.includes(date)) {
      setErr('This day is already on the closing sheet');
      return;
    }
    setBusy(true);
    setErr('');
    try {
      await api.post('/api/daily-closing', { date, status: 'Open' });
      await api.post('/api/note-counts', { date });
      onCreated(date);
      setDate('');
    } catch (e: any) {
      setErr(e.message || 'Could not create the day');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2">
      <Field label="Date">
        <TextInput type="date" value={date} onChange={setDate} />
      </Field>
      {err ? <p className="text-[11px] text-ember-400">{err}</p> : null}
      <Button size="sm" onClick={submit} disabled={busy} className="w-full">
        {busy ? <RefreshCw size={13} className="animate-spin" /> : null} Create closing day
      </Button>
      <p className="text-[10px] text-bone-600">
        {existing.length} days in the current closing sheet.
      </p>
    </div>
  );
}
