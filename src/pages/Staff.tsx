import { useCallback, useEffect, useMemo, useState } from 'react';
import { UsersRound, UserPlus, Trash2, Pencil, Save, RefreshCw, RotateCcw, Lock } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../contexts/useAuth';
import { PKR, num, fmtDateShort, weekday } from '../lib/format';
import { useMonths } from '../contexts/MonthContext';
import {
  Card,
  CardHeader,
  Button,
  Field,
  NumberInput,
  TextInput,
  Select,
  Modal,
  Spinner,
  ErrorBanner,
} from '../components/ui';

const CYCLE = ['P', 'H', 'A'];

type AttendanceRow = {
  staff_id: number;
  work_date: string;
  status: string;
  created_by: string | null;
  updated_by: string | null;
};

export default function Staff() {
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyCell, setBusyCell] = useState('');
  const [salaryDraft, setSalaryDraft] = useState<Record<number, number>>({});
  const [modal, setModal] = useState<{ open: boolean; staff?: any }>({ open: false });
  const { active, activeMonth, isClosed, loading: monthsLoading } = useMonths();

  const load = useCallback(async () => {
    if (!active) {
      setLoading(false);
      return;
    }
    setError('');
    try {
      const d = await api.get(`/api/staff?month=${active}`);
      setData(d);
      const drafts: Record<number, number> = {};
      (d.staff || []).forEach((s: any) => {
        drafts[s.id] = Number(s.salary) || 0;
      });
      setSalaryDraft(drafts);
    } catch (e: any) {
      setError(e.message || 'Could not load the attendance sheet');
    } finally {
      setLoading(false);
    }
  }, [active]);

  useEffect(() => {
    load();
  }, [load]);

  const statusMap = useMemo(() => {
    const m = new Map<string, AttendanceRow>();
    (data?.matrix || []).forEach((a: AttendanceRow) => m.set(`${a.staff_id}|${a.work_date}`, a));
    return m;
  }, [data]);

  const cycle = async (staffId: number, date: string, current: string) => {
    if (isClosed) return;
    const idx = CYCLE.indexOf((current || 'A').toUpperCase());
    const next = CYCLE[(idx + 1) % CYCLE.length];
    setBusyCell(`${staffId}|${date}`);
    try {
      await api.put('/api/staff', { staff_id: staffId, work_date: date, status: next });
      await load();
    } catch (e: any) {
      setError(e.message || 'Could not update attendance');
    } finally {
      setBusyCell('');
    }
  };

  const markDay = async (date: string) => {
    if (isClosed) return;
    setBusyCell(`all|${date}`);
    try {
      await api.put('/api/staff', { all: true, work_date: date, status: 'P' });
      await load();
    } catch (e: any) {
      setError(e.message || 'Could not mark the day');
    } finally {
      setBusyCell('');
    }
  };

  const saveSalary = async (id: number) => {
    const value = salaryDraft[id];
    const current = data?.staff?.find((s: any) => s.id === id);
    if (!current || Number(current.salary) === Number(value)) return;
    try {
      await api.put('/api/staff', { id, salary: value, effective_month: active });
      await load();
    } catch (e: any) {
      setError(e.message || 'Could not update the salary');
    }
  };

  const remove = async (id: number) => {
    if (
      !window.confirm(
        'Delete this employee? The employee record and their attendance records for this period will be removed. Ledger entries stay in place.',
      )
    )
      return;
    try {
      await api.del('/api/staff', { id });
      await load();
    } catch (e: any) {
      setError(e.message || 'Could not remove the employee');
    }
  };

  if (loading || monthsLoading) return <Spinner label="Loading the attendance sheet" />;
  if (error && !data) return <ErrorBanner message={error} onRetry={load} />;

  const days: string[] = data?.days || [];
  const staff: any[] = data?.staff || [];
  const dailyTotals: any[] = data?.daily_totals || [];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Mini label="Employees" value={String(staff.length)} />
        <Mini label="Days recorded" value={String(days.length)} />
        <Mini label="Month payroll" value={PKR(data?.month_payroll || 0)} accent="text-fried-400" />
        <Mini
          label="Average daily wage bill"
          value={PKR(days.length ? (data?.month_payroll || 0) / days.length : 0)}
          accent="text-bone-100"
        />
      </div>

      {error ? <ErrorBanner message={error} onRetry={load} /> : null}

      {isClosed ? (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-coal-700 bg-coal-900/70 px-4 py-3 text-xs text-bone-400">
          <Lock size={14} className="shrink-0 text-bone-500" />
          <span className="flex-1">
            <span className="font-medium text-bone-200">{activeMonth?.label}</span> is closed — attendance for
            this period is locked. Switch periods from the header to record another month.
          </span>
        </div>
      ) : null}

      <Card padded={false}>
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5">
          <CardHeader
            title={`${activeMonth?.label || 'Attendance'} Matrix`}
            subtitle="Click a cell to cycle Present → Half Day → Absent. Payroll feeds the daily closing."
            icon={<UsersRound size={15} />}
          />
          <Button size="sm" variant="outline" onClick={() => setModal({ open: true })} className="mb-4">
            <UserPlus size={13} /> Add employee
          </Button>
        </div>

        <div className="overflow-x-auto scroll-thin">
          <table className="w-full min-w-[1400px] text-left text-[11px]">
            <thead>
              <tr className="border-y border-coal-800 bg-coal-850/40 text-[9px] uppercase tracking-[0.08em] text-bone-600">
                <th className="sticky left-0 z-20 bg-coal-900 px-3 py-2 font-medium">Employee</th>
                <th className="px-2 py-2 text-right font-medium">Salary</th>
                <th className="px-2 py-2 text-right font-medium">Payroll</th>
                {days.map((d) => (
                  <th key={d} className="px-1 py-2 text-center font-medium">
                    <button
                      onClick={() => markDay(d)}
                      disabled={isClosed}
                      title="Mark every employee present for this day"
                      className="flex flex-col items-center transition hover:text-fried-400 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <span>{fmtDateShort(d)}</span>
                      <span className="text-[8px] text-bone-600">{weekday(d)}</span>
                    </button>
                  </th>
                ))}
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {staff.map((s) => (
                <tr key={s.id} className="border-b border-coal-850/70 hover:bg-coal-850/40">
                  <td className="sticky left-0 z-10 bg-coal-900 px-3 py-1.5">
                    <p className="text-xs font-medium text-bone-100">{s.name}</p>
                    <p className="text-[10px] text-bone-600">
                      {s.role || 'Staff'} · changed by {s.updated_by || s.created_by || '—'}
                    </p>
                  </td>
                  <td className="px-2 py-1.5">
                    <div className="flex items-center justify-end gap-1">
                      <input
                        type="number"
                        value={salaryDraft[s.id] ?? s.salary}
                        disabled={isClosed}
                        onChange={(e) =>
                          setSalaryDraft((p) => ({ ...p, [s.id]: Number(e.target.value) || 0 }))
                        }
                        onBlur={() => saveSalary(s.id)}
                        className="num w-16 rounded-lg border border-coal-750 bg-coal-850 px-1.5 py-1 text-right text-[11px] text-bone-200 outline-none focus:border-fried-500/70 disabled:opacity-50"
                      />
                      <button
                        onClick={() => saveSalary(s.id)}
                        disabled={isClosed}
                        className="rounded p-1 text-bone-600 transition hover:text-fried-400 disabled:opacity-40"
                        title="Save salary"
                      >
                        <Save size={12} />
                      </button>
                    </div>
                  </td>
                  <td className="num px-2 py-1.5 text-right text-fried-400">{num(s.payroll)}</td>
                  {days.map((d) => {
                    const attendance = statusMap.get(`${s.id}|${d}`);
                    const st = attendance?.status || '';
                    const key = `${s.id}|${d}`;
                    const present = st.toUpperCase() === 'P' || st.toUpperCase() === 'PRESENT';
                    const half = ['H', 'HD', 'HALF', 'HALF DAY'].includes(st.toUpperCase());
                    return (
                      <td key={d} className="px-0.5 py-1 text-center">
                        <button
                          disabled={busyCell === key || isClosed}
                          onClick={() => cycle(s.id, d, st)}
                          title={`${s.name} — ${fmtDateShort(d)} (${st || 'not marked'}); changed by ${attendance?.updated_by || attendance?.created_by || '—'}`}
                          className={`mx-auto grid h-6 w-6 place-items-center rounded-md border text-[9px] font-bold transition ${
                            present
                              ? 'border-jade-500/40 bg-jade-500/15 text-jade-400'
                              : half
                                ? 'border-fried-500/40 bg-fried-500/15 text-fried-400'
                                : st
                                  ? 'border-ember-500/40 bg-ember-500/15 text-ember-400'
                                  : 'border-coal-800 bg-coal-850/50 text-bone-700 hover:border-coal-700'
                          }`}
                        >
                          {busyCell === key ? (
                            <RefreshCw size={9} className="animate-spin" />
                          ) : st ? (
                            st.toUpperCase().slice(0, 2)
                          ) : (
                            '·'
                          )}
                        </button>
                      </td>
                    );
                  })}
                  <td className="px-3 py-1.5">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => setModal({ open: true, staff: s })}
                        className="rounded p-1 text-bone-600 transition hover:text-fried-400"
                        title="Edit employee"
                      >
                        <Pencil size={12} />
                      </button>
                      {user?.role === 'admin' ? (
                        <button
                          onClick={() => remove(s.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-coal-750 px-2 py-1 text-[10px] font-medium text-bone-500 transition hover:border-ember-500/60 hover:bg-ember-500/10 hover:text-ember-400"
                          title="Delete this employee and their attendance records"
                        >
                          <Trash2 size={11} /> Delete
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-coal-700 bg-coal-850/60 text-[9px] uppercase tracking-[0.08em] text-bone-500">
                <td className="sticky left-0 z-10 bg-coal-850 px-3 py-2.5 font-semibold text-bone-300">
                  Daily payroll
                </td>
                <td className="px-2 py-2.5" />
                <td className="num px-2 py-2.5 text-right text-fried-400">{num(data?.month_payroll || 0)}</td>
                {dailyTotals.map((t) => (
                  <td key={t.date} className="num px-0.5 py-2.5 text-center text-[9px] text-bone-400">
                    {num(t.amount)}
                  </td>
                ))}
                <td />
              </tr>
            </tfoot>
          </table>
        </div>

        <div className="flex flex-wrap items-center gap-4 px-5 py-4 text-[11px] text-bone-500">
          <span className="flex items-center gap-1.5">
            <span className="grid h-5 w-5 place-items-center rounded border border-jade-500/40 bg-jade-500/15 text-[9px] font-bold text-jade-400">
              P
            </span>
            Present (full day)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="grid h-5 w-5 place-items-center rounded border border-fried-500/40 bg-fried-500/15 text-[9px] font-bold text-fried-400">
              H
            </span>
            Half day (0.5)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="grid h-5 w-5 place-items-center rounded border border-ember-500/40 bg-ember-500/15 text-[9px] font-bold text-ember-400">
              A
            </span>
            Absent (0)
          </span>
          <span className="ml-auto flex items-center gap-1.5 text-bone-600">
            <RotateCcw size={11} /> Click a day header to mark everyone present
          </span>
          <span className="text-bone-600">
            Salary changes apply from {activeMonth?.label || 'the selected month'} onward; previous months keep
            their rate.
          </span>
        </div>
      </Card>

      <EmployeeModal
        open={modal.open}
        staff={modal.staff}
        effectiveMonth={active}
        isClosed={isClosed}
        onClose={() => setModal({ open: false })}
        onSaved={() => {
          setModal({ open: false });
          load();
        }}
      />
    </div>
  );
}

function Mini({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div className="rounded-2xl border border-coal-750/70 bg-coal-900/70 px-4 py-3">
      <p className="text-[10px] uppercase tracking-[0.14em] text-bone-600">{label}</p>
      <p className={`num mt-1 text-base font-semibold ${accent || 'text-bone-100'}`}>{value}</p>
    </div>
  );
}

function EmployeeModal({
  open,
  staff,
  effectiveMonth,
  isClosed,
  onClose,
  onSaved,
}: {
  open: boolean;
  staff?: any;
  effectiveMonth: string;
  isClosed: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState('');
  const [salary, setSalary] = useState(0);
  const [role, setRole] = useState('Staff');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setName(staff?.name || '');
      setSalary(Number(staff?.salary) || 0);
      setRole(staff?.role || 'Staff');
      setErr('');
    }
  }, [open, staff]);

  const submit = async () => {
    if (!name.trim()) {
      setErr('Employee name is required');
      return;
    }
    setBusy(true);
    try {
      if (staff) {
        const updates: Record<string, unknown> = { id: staff.id, name, role };
        if (!isClosed) {
          updates.salary = salary;
          updates.effective_month = effectiveMonth;
        }
        await api.put('/api/staff', updates);
      } else {
        await api.post('/api/staff', { name, salary, role });
      }
      onSaved();
    } catch (e: any) {
      setErr(e.message || 'Could not save the employee');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={staff ? 'Edit employee' : 'Add employee'}
      subtitle="Daily wage rate drives the payroll row on every closing day"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={busy}>
            {busy ? <RefreshCw size={13} className="animate-spin" /> : null} Save
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Employee name">
          <TextInput value={name} onChange={setName} placeholder="e.g. Andaleeb Ahmed" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Daily salary (PKR)">
            <NumberInput value={salary} onChange={setSalary} step={50} disabled={!!staff && isClosed} />
          </Field>
          <Field label="Role">
            <Select
              value={role}
              onChange={setRole}
              options={[
                { value: 'Staff', label: 'Staff' },
                { value: 'Waiter', label: 'Waiter' },
                { value: 'Kitchen', label: 'Kitchen' },
                { value: 'Chef', label: 'Chef' },
                { value: 'BBQ', label: 'BBQ' },
                { value: 'Tandoor', label: 'Tandoor' },
                { value: 'Pak Ada', label: 'Pak Ada' },
                { value: 'Delivery', label: 'Delivery' },
                { value: 'Cashier', label: 'Cashier' },
              ]}
            />
          </Field>
        </div>
        {err ? <p className="text-[11px] text-ember-400">{err}</p> : null}
      </div>
    </Modal>
  );
}
