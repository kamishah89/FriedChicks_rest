import { useEffect, useRef, useState } from 'react';
import {
  CalendarDays,
  ChevronDown,
  Lock,
  LockOpen,
  PlusCircle,
  Check,
  X,
} from 'lucide-react';
import { useMonths } from '../contexts/MonthContext';
import { PKR } from '../lib/format';
import { Button, Modal } from './ui';

function nextPeriod(month: string) {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + 1, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

function periodLabel(month: string) {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export default function MonthSwitcher() {
  const { months, active, activeMonth, isClosed, setActive, closeMonth, reopenMonth, openMonth } =
    useMonths();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [openNext, setOpenNext] = useState(true);
  const [anyMonth, setAnyMonth] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const following = active ? nextPeriod(active) : '';
  const followingExists = months.some((m) => m.month === following);
  const stats = activeMonth?.stats;

  const runClose = async () => {
    setBusy(true);
    setErr('');
    try {
      await closeMonth(active, openNext);
      setConfirm(false);
    } catch (e: any) {
      setErr(e.message || 'Could not close the period');
    } finally {
      setBusy(false);
    }
  };

  const runReopen = async () => {
    setBusy(true);
    setErr('');
    try {
      await reopenMonth(active);
    } catch (e: any) {
      setErr(e.message || 'Could not reopen the period');
    } finally {
      setBusy(false);
    }
  };

  const runOpenNext = async () => {
    setBusy(true);
    setErr('');
    try {
      await openMonth(following);
      setOpen(false);
    } catch (e: any) {
      setErr(e.message || 'Could not open the period');
    } finally {
      setBusy(false);
    }
  };

  const runOpenAny = async () => {
    if (!anyMonth) {
      setErr('Pick a month first');
      return;
    }
    setBusy(true);
    setErr('');
    try {
      await openMonth(anyMonth);
      setAnyMonth('');
      setOpen(false);
    } catch (e: any) {
      setErr(e.message || 'Could not open the period');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative no-print" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 rounded-xl border border-coal-750 bg-coal-900/80 px-3 py-1.5 text-xs font-medium text-bone-200 transition hover:border-coal-600"
      >
        <CalendarDays size={14} className="text-fried-400" />
        <span className="hidden sm:inline">{activeMonth?.label || 'Select period'}</span>
        <span className="sm:hidden">{activeMonth?.label?.slice(0, 3) || '—'}</span>
        <span
          className={`rounded-full border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.1em] ${
            isClosed
              ? 'border-coal-700 bg-coal-850 text-bone-400'
              : 'border-jade-500/30 bg-jade-500/10 text-jade-400'
          }`}
        >
          {isClosed ? 'Closed' : 'Open'}
        </span>
        <ChevronDown size={13} className={`text-bone-500 transition ${open ? 'rotate-180' : ''}`} />
      </button>

      {open ? (
        <div className="absolute right-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-2xl border border-coal-700 bg-coal-900 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.9)]">
          <p className="border-b border-coal-800 px-4 py-2.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-bone-600">
            Closing periods
          </p>
          <div className="max-h-72 overflow-y-auto scroll-thin">
            {months.length === 0 ? (
              <p className="px-4 py-6 text-center text-xs text-bone-500">No periods yet.</p>
            ) : (
              months
                .slice()
                .reverse()
                .map((m) => (
                  <button
                    key={m.month}
                    onClick={() => {
                      setActive(m.month);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 border-b border-coal-850/70 px-4 py-2.5 text-left transition hover:bg-coal-850 ${
                      m.month === active ? 'bg-fried-500/10' : ''
                    }`}
                  >
                    <span
                      className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${
                        m.status === 'closed'
                          ? 'bg-coal-800 text-bone-500'
                          : 'bg-jade-500/15 text-jade-400'
                      }`}
                    >
                      {m.status === 'closed' ? <Lock size={12} /> : <LockOpen size={12} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-medium text-bone-100">{m.label}</span>
                      <span className="block text-[10px] text-bone-600">
                        {m.stats.recorded_days}/{m.stats.days} days · {PKR(m.stats.sales)}
                      </span>
                    </span>
                    {m.month === active ? <Check size={14} className="text-fried-400" /> : null}
                  </button>
                ))
            )}
          </div>

          <div className="space-y-2 border-t border-coal-800 p-3">
            {err ? <p className="text-[11px] text-ember-400">{err}</p> : null}
            {!isClosed ? (
              <Button size="sm" className="w-full" onClick={() => { setConfirm(true); setOpen(false); }}>
                <Lock size={13} /> Close & save {activeMonth?.label}
              </Button>
            ) : (
              <Button size="sm" variant="outline" className="w-full" onClick={runReopen} disabled={busy}>
                <LockOpen size={13} /> Reopen this period
              </Button>
            )}
            {following && !followingExists ? (
              <Button size="sm" variant="subtle" className="w-full" onClick={runOpenNext} disabled={busy}>
                <PlusCircle size={13} /> Continue with {periodLabel(following)}
              </Button>
            ) : null}

            <div className="rounded-xl border border-coal-800 bg-coal-850/50 p-2.5">
              <label className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.14em] text-bone-600">
                Open another period
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="month"
                  value={anyMonth}
                  onChange={(e) => setAnyMonth(e.target.value)}
                  className="num min-w-0 flex-1 rounded-lg border border-coal-750 bg-coal-900 px-2 py-1.5 text-xs text-bone-100 outline-none focus:border-fried-500/70"
                />
                <Button size="sm" variant="subtle" onClick={runOpenAny} disabled={busy || !anyMonth}>
                  <PlusCircle size={12} /> Open
                </Button>
              </div>
              <p className="mt-1.5 text-[10px] leading-relaxed text-bone-600">
                Any month can be opened. The closing sheet, note counts and a staff attendance
                slot for every day are created automatically.
              </p>
            </div>
          </div>
        </div>
      ) : null}

      <Modal
        open={confirm}
        onClose={() => setConfirm(false)}
        title={`Close ${activeMonth?.label || ''}?`}
        subtitle="Closing saves the period to the database, locks the closing sheet, note counts and attendance, and stores the final totals."
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirm(false)}>
              Cancel
            </Button>
            <Button onClick={runClose} disabled={busy}>
              {busy ? 'Saving…' : 'Close & save to database'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-coal-800 bg-coal-850/60 p-3">
            <p className="text-[10px] uppercase tracking-[0.16em] text-bone-600">Period summary</p>
            <div className="mt-2 space-y-1.5 text-xs">
              <Line label="Days with closing data" value={`${stats?.recorded_days ?? 0} of ${stats?.days ?? 0}`} />
              <Line label="Computer sales" value={PKR(stats?.sales)} />
              <Line label="Total expanse" value={PKR(stats?.expense)} />
              <Line label="Net operating profit" value={PKR(stats?.net)} tone={(stats?.net ?? 0) >= 0 ? 'jade' : 'ember'} />
              <Line label="Expected closing cash" value={PKR(stats?.expected)} />
              <Line label="Cash variance" value={PKR(stats?.variance, { sign: true })} />
            </div>
            {(stats?.recorded_days ?? 0) < (stats?.days ?? 0) ? (
              <p className="mt-2 rounded-lg border border-fried-500/25 bg-fried-500/10 px-2.5 py-1.5 text-[11px] text-fried-300">
                {(stats?.days ?? 0) - (stats?.recorded_days ?? 0)} day(s) still have no figures. You can still
                close the period, but the totals will only reflect the recorded days.
              </p>
            ) : null}
          </div>

          <label className="flex items-start gap-2.5 rounded-xl border border-coal-800 bg-coal-850/40 p-3 text-xs text-bone-300">
            <input
              type="checkbox"
              checked={openNext}
              onChange={(e) => setOpenNext(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[var(--color-fried-500)]"
            />
            <span>
              <span className="block font-medium text-bone-100">
                Continue with {periodLabel(following)}
              </span>
              <span className="mt-0.5 block text-[11px] text-bone-500">
                Saves this period to the database, then opens {periodLabel(following)} with the closing cash and
                daily float carried forward. The new period gets a closing row, a note count and a staff
                attendance slot for every day automatically.
              </span>
            </span>
          </label>
        </div>
      </Modal>
    </div>
  );
}

function Line({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: 'jade' | 'ember';
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-bone-500">{label}</span>
      <span
        className={`num ${
          tone === 'jade' ? 'text-jade-400' : tone === 'ember' ? 'text-ember-400' : 'text-bone-100'
        }`}
      >
        {value}
      </span>
    </div>
  );
}
