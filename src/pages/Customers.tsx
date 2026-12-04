import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  UserRound,
  UserPlus,
  Trash2,
  Pencil,
  FileText,
  ArrowDownLeft,
  ArrowUpRight,
  RefreshCw,
  Search,
} from 'lucide-react';
import { api } from '../lib/api';
import { PKR, num, fmtDateShort, monthEndDate } from '../lib/format';
import { useMonths } from '../contexts/MonthContext';
import {
  Card,
  CardHeader,
  Button,
  Field,
  NumberInput,
  TextInput,
  Modal,
  Spinner,
  ErrorBanner,
  Badge,
  EmptyState,
} from '../components/ui';

export default function Customers() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [accountModal, setAccountModal] = useState<{ open: boolean; customer?: any }>({ open: false });
  const [txModal, setTxModal] = useState<{ open: boolean; customer?: any; kind: 'bill' | 'receipt' }>({
    open: false,
    kind: 'bill',
  });

  const load = useCallback(async () => {
    setError('');
    try {
      const d = await api.get('/api/customers');
      setData(d);
    } catch (e: any) {
      setError(e.message || 'Could not load customers');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const customers: any[] = useMemo(() => {
    let list: any[] = data?.customers || [];
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (c) =>
          String(c.name).toLowerCase().includes(q) ||
          String(c.code).toLowerCase().includes(q) ||
          String(c.address || '').toLowerCase().includes(q),
      );
    }
    if (filter === 'staff') list = list.filter((c) => String(c.address).toUpperCase() === 'STAFF');
    if (filter === 'owing') list = list.filter((c) => c.balance > 0);
    if (filter === 'core') list = list.filter((c) => c.in_dashboard);
    return list;
  }, [data, search, filter]);

  const remove = async (c: any) => {
    if (!window.confirm(`Delete ${c.name}? Their ledger entries stay in place.`)) return;
    try {
      await api.del('/api/customers', { id: c.id });
      await load();
    } catch (e: any) {
      setError(e.message || 'Could not delete the customer');
    }
  };

  if (loading) return <Spinner label="Loading customer accounts" />;
  if (error && !data) return <ErrorBanner message={error} onRetry={load} />;

  const s = data?.summary || {};

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Mini label="Accounts" value={String(s.accounts || 0)} />
        <Mini
          label="Receivables (dashboard book)"
          value={PKR(s.dashboard_total || 0)}
          accent="text-fried-400"
          sub={`all accounts ${PKR(s.total_balance || 0)}`}
        />
        <Mini label="Accounts owing" value={String(s.owing || 0)} accent="text-ember-400" />
        <Mini
          label="Top debtor"
          value={s.top ? s.top.name : '—'}
          accent="text-bone-100"
          sub={s.top ? PKR(s.top.amount) : ''}
        />
      </div>

      {error ? <ErrorBanner message={error} onRetry={load} /> : null}

      <Card padded={false}>
        <div className="flex flex-wrap items-center gap-3 px-5 pt-5">
          <div className="relative min-w-[200px] flex-1">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-bone-600" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, id or area…"
              className="w-full rounded-xl border border-coal-700 bg-coal-850/80 py-2 pl-9 pr-3 text-sm text-bone-100 outline-none transition placeholder:text-bone-600 focus:border-fried-500/70"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { v: 'all', l: 'All' },
              { v: 'staff', l: 'Staff' },
              { v: 'owing', l: 'Owing' },
              { v: 'core', l: 'Dashboard book' },
            ].map((f) => (
              <button
                key={f.v}
                onClick={() => setFilter(f.v)}
                className={`rounded-lg border px-3 py-1.5 text-xs transition ${
                  filter === f.v
                    ? 'border-fried-500/50 bg-fried-500/15 text-fried-300'
                    : 'border-coal-800 bg-coal-850/60 text-bone-500 hover:border-coal-700 hover:text-bone-200'
                }`}
              >
                {f.l}
              </button>
            ))}
          </div>
          <Button size="sm" onClick={() => setAccountModal({ open: true })} className="mb-4">
            <UserPlus size={13} /> New account
          </Button>
        </div>

        <div className="mt-4 overflow-x-auto scroll-thin">
          {customers.length === 0 ? (
            <EmptyState
              title="No accounts match this filter"
              hint="Try clearing the search or switching the filter tab."
              icon={<UserRound size={26} />}
            />
          ) : (
            <table className="w-full min-w-[1000px] text-left text-xs">
              <thead>
                <tr className="border-y border-coal-800 bg-coal-850/40 text-[9px] uppercase tracking-[0.1em] text-bone-600">
                  <th className="px-4 py-2.5 font-medium">ID</th>
                  <th className="px-3 py-2.5 font-medium">Customer</th>
                  <th className="px-3 py-2.5 font-medium">Area</th>
                  <th className="px-3 py-2.5 text-right font-medium">Debit (bills)</th>
                  <th className="px-3 py-2.5 text-right font-medium">Credit (paid)</th>
                  <th className="px-3 py-2.5 text-right font-medium">Balance</th>
                  <th className="px-3 py-2.5 font-medium">Last activity</th>
                  <th className="px-3 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.id} className="border-b border-coal-850/70 transition hover:bg-coal-850/40">
                    <td className="px-4 py-2.5 text-bone-500">{c.code}</td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-bone-100">{c.name}</span>
                        {String(c.address).toUpperCase() === 'STAFF' ? (
                          <Badge tone="violet">Staff</Badge>
                        ) : null}
                        {c.in_dashboard ? null : <Badge tone="neutral">Extra</Badge>}
                      </div>
                      {c.phone ? <p className="text-[10px] text-bone-600">{c.phone}</p> : null}
                    </td>
                    <td className="px-3 py-2.5 text-bone-400">{c.address || '—'}</td>
                    <td className="num px-3 py-2.5 text-right text-bone-300">{num(c.debit)}</td>
                    <td className="num px-3 py-2.5 text-right text-bone-400">{num(c.credit)}</td>
                    <td
                      className={`num px-3 py-2.5 text-right font-semibold ${
                        c.balance > 0 ? 'text-fried-400' : c.balance < 0 ? 'text-jade-400' : 'text-bone-500'
                      }`}
                    >
                      {num(c.balance)}
                    </td>
                    <td className="px-3 py-2.5 text-bone-500">{fmtDateShort(c.last_activity)}</td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => setTxModal({ open: true, customer: c, kind: 'bill' })}
                          title="Credit sale"
                          className="rounded-lg border border-coal-750 p-1.5 text-fried-400 transition hover:border-fried-500/50 hover:bg-fried-500/10"
                        >
                          <ArrowUpRight size={13} />
                        </button>
                        <button
                          onClick={() => setTxModal({ open: true, customer: c, kind: 'receipt' })}
                          title="Record receipt"
                          className="rounded-lg border border-coal-750 p-1.5 text-jade-400 transition hover:border-jade-500/50 hover:bg-jade-500/10"
                        >
                          <ArrowDownLeft size={13} />
                        </button>
                        <Link
                          to={`/customers/${encodeURIComponent(c.name)}/statement`}
                          title="Statement"
                          className="rounded-lg border border-coal-750 p-1.5 text-bone-300 transition hover:border-fried-500/50 hover:text-fried-400"
                        >
                          <FileText size={13} />
                        </Link>
                        <button
                          onClick={() => setAccountModal({ open: true, customer: c })}
                          title="Edit"
                          className="rounded-lg border border-coal-750 p-1.5 text-bone-400 transition hover:text-fried-400"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          onClick={() => remove(c)}
                          title="Delete"
                          className="rounded-lg border border-coal-750 p-1.5 text-bone-400 transition hover:border-ember-500/50 hover:text-ember-400"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      <AccountModal
        open={accountModal.open}
        customer={accountModal.customer}
        onClose={() => setAccountModal({ open: false })}
        onSaved={() => {
          setAccountModal({ open: false });
          load();
        }}
      />
      <TxModal
        open={txModal.open}
        customer={txModal.customer}
        kind={txModal.kind}
        onClose={() => setTxModal({ ...txModal, open: false })}
        onSaved={() => {
          setTxModal({ ...txModal, open: false });
          load();
        }}
      />
    </div>
  );
}

function Mini({ label, value, accent, sub }: { label: string; value: string; accent?: string; sub?: string }) {
  return (
    <div className="rounded-2xl border border-coal-750/70 bg-coal-900/70 px-4 py-3">
      <p className="text-[10px] uppercase tracking-[0.14em] text-bone-600">{label}</p>
      <p className={`mt-1 truncate text-base font-semibold ${accent || 'text-bone-100'}`}>{value}</p>
      {sub ? <p className="num text-[11px] text-bone-500">{sub}</p> : null}
    </div>
  );
}

function AccountModal({
  open,
  customer,
  onClose,
  onSaved,
}: {
  open: boolean;
  customer?: any;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('Kot Momin');
  const [core, setCore] = useState(true);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setName(customer?.name || '');
      setCode(customer?.code || '');
      setPhone(customer?.phone || '');
      setAddress(customer?.address ?? 'Kot Momin');
      setCore(customer ? !!customer.in_dashboard : true);
      setErr('');
    }
  }, [open, customer]);

  const submit = async () => {
    if (!name.trim()) {
      setErr('Customer name is required');
      return;
    }
    setBusy(true);
    try {
      if (customer) {
        await api.put('/api/customers', {
          id: customer.id,
          name,
          code,
          phone,
          address,
          in_dashboard: core,
        });
      } else {
        await api.post('/api/customers', { name, code, phone, address, in_dashboard: core });
      }
      onSaved();
    } catch (e: any) {
      setErr(e.message || 'Could not save the account');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={customer ? 'Edit customer account' : 'New customer account'}
      subtitle="Accounts included in the dashboard book feed the receivables totals"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={busy}>
            {busy ? <RefreshCw size={13} className="animate-spin" /> : null} Save account
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Customer name">
          <TextInput value={name} onChange={setName} placeholder="e.g. Bhai Atif Gara" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Customer ID" hint="Leave blank to auto-generate">
            <TextInput value={code} onChange={setCode} placeholder="C-000" />
          </Field>
          <Field label="Phone">
            <TextInput value={phone} onChange={setPhone} placeholder="0300-1234567" />
          </Field>
        </div>
        <Field label="Address / area">
          <TextInput value={address} onChange={setAddress} placeholder="Kot Momin" />
        </Field>
        <label className="flex items-center gap-2 text-xs text-bone-400">
          <input
            type="checkbox"
            checked={core}
            onChange={(e) => setCore(e.target.checked)}
            className="h-4 w-4 accent-[var(--color-fried-500)]"
          />
          Include in dashboard receivables book
        </label>
        {err ? <p className="text-[11px] text-ember-400">{err}</p> : null}
      </div>
    </Modal>
  );
}

function TxModal({
  open,
  customer,
  kind,
  onClose,
  onSaved,
}: {
  open: boolean;
  customer?: any;
  kind: 'bill' | 'receipt';
  onClose: () => void;
  onSaved: () => void;
}) {
  const { active } = useMonths();
  const [date, setDate] = useState(monthEndDate(active));
  const [amount, setAmount] = useState(0);
  const [description, setDescription] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setDate(monthEndDate(active));
      setAmount(0);
      setDescription(kind === 'bill' ? 'Food bill' : 'Cash received');
      setErr('');
    }
  }, [open, kind, active]);

  const submit = async () => {
    if (!customer) return;
    if (!amount || amount <= 0) {
      setErr('Enter an amount greater than zero');
      return;
    }
    setBusy(true);
    try {
      await api.post('/api/customer-transactions', {
        tx_date: date,
        party: customer.name,
        description,
        debit: kind === 'bill' ? amount : 0,
        credit: kind === 'receipt' ? amount : 0,
      });
      onSaved();
    } catch (e: any) {
      setErr(e.message || 'Could not save the transaction');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={kind === 'bill' ? 'Credit sale' : 'Record receipt'}
      subtitle={customer ? customer.name : ''}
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
        <Field label="Date">
          <TextInput type="date" value={date} onChange={setDate} />
        </Field>
        <Field label={kind === 'bill' ? 'Bill amount (PKR)' : 'Amount received (PKR)'}>
          <NumberInput value={amount} onChange={setAmount} step={100} />
        </Field>
        <Field label="Description">
          <TextInput value={description} onChange={setDescription} />
        </Field>
        {err ? <p className="text-[11px] text-ember-400">{err}</p> : null}
      </div>
    </Modal>
  );
}
