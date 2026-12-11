import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Store,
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
import { useAuth } from '../contexts/useAuth';
import { PKR, num, fmtDateShort, todayDate } from '../lib/format';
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
  Badge,
  EmptyState,
} from '../components/ui';

export default function Vendors() {
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [filter, setFilter] = useState('all');
  const [vendorModal, setVendorModal] = useState<{ open: boolean; vendor?: any }>({ open: false });
  const [txModal, setTxModal] = useState<{ open: boolean; vendor?: any; kind: 'purchase' | 'payment' }>({
    open: false,
    kind: 'purchase',
  });

  const load = useCallback(async () => {
    setError('');
    try {
      const d = await api.get('/api/vendors');
      setData(d);
    } catch (e: any) {
      setError(e.message || 'Could not load vendors');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const vendors: any[] = useMemo(() => {
    let list: any[] = data?.vendors || [];
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (v) =>
          String(v.name).toLowerCase().includes(q) ||
          String(v.code).toLowerCase().includes(q) ||
          String(v.category || '').toLowerCase().includes(q),
      );
    }
    if (category !== 'all') list = list.filter((v) => v.category === category);
    if (filter === 'payable') list = list.filter((v) => v.balance < 0);
    if (filter === 'advance') list = list.filter((v) => v.balance > 0);
    return list;
  }, [data, search, category, filter]);

  const remove = async (v: any) => {
    if (!window.confirm(`Delete ${v.name}? Their ledger entries stay in place.`)) return;
    try {
      await api.del('/api/vendors', { id: v.id });
      await load();
    } catch (e: any) {
      setError(e.message || 'Could not delete the vendor');
    }
  };

  if (loading) return <Spinner label="Loading vendor accounts" />;
  if (error && !data) return <ErrorBanner message={error} onRetry={load} />;

  const s = data?.summary || {};
  const categories: string[] = data?.categories || [];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Mini label="Vendor accounts" value={String(s.accounts || 0)} />
        <Mini
          label="Payables (dashboard book)"
          value={PKR(s.dashboard_total || 0)}
          accent="text-ember-400"
          sub={`all accounts ${PKR(s.payable || 0)}`}
        />
        <Mini label="Advances paid" value={PKR(s.advance || 0)} accent="text-jade-400" />
        <Mini
          label="Largest payable"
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
              placeholder="Search vendor, id or category…"
              className="w-full rounded-xl border border-coal-700 bg-coal-850/80 py-2 pl-9 pr-3 text-sm text-bone-100 outline-none transition placeholder:text-bone-600 focus:border-fried-500/70"
            />
          </div>
          <div className="w-full sm:w-52">
            <Select
              value={category}
              onChange={setCategory}
              options={[{ value: 'all', label: 'All categories' }, ...categories.map((c) => ({ value: c, label: c }))]}
            />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { v: 'all', l: 'All' },
              { v: 'payable', l: 'Payable' },
              { v: 'advance', l: 'Advance' },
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
          <Button size="sm" onClick={() => setVendorModal({ open: true })} className="mb-4">
            <UserPlus size={13} /> New vendor
          </Button>
        </div>

        <div className="mt-4 overflow-x-auto scroll-thin">
          {vendors.length === 0 ? (
            <EmptyState
              title="No vendors match this filter"
              hint="Adjust the category or clear the search."
              icon={<Store size={26} />}
            />
          ) : (
            <table className="w-full min-w-[1100px] text-left text-xs">
              <thead>
                <tr className="border-y border-coal-800 bg-coal-850/40 text-[9px] uppercase tracking-[0.1em] text-bone-600">
                  <th className="px-4 py-2.5 font-medium">ID</th>
                  <th className="px-3 py-2.5 font-medium">Vendor</th>
                  <th className="px-3 py-2.5 font-medium">Category</th>
                  <th className="px-3 py-2.5 text-right font-medium">Purchases</th>
                  <th className="px-3 py-2.5 text-right font-medium">Payments</th>
                  <th className="px-3 py-2.5 text-right font-medium">Payable</th>
                  <th className="px-3 py-2.5 font-medium">Last activity</th>
                  <th className="px-3 py-2.5 font-medium">Last changed by</th>
                  <th className="px-3 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {vendors.map((v) => (
                  <tr key={v.id} className="border-b border-coal-850/70 transition hover:bg-coal-850/40">
                    <td className="px-4 py-2.5 text-bone-500">{v.code}</td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-bone-100">{v.name}</span>
                        {v.in_dashboard ? null : <Badge tone="neutral">Extra</Badge>}
                      </div>
                      {v.phone ? <p className="text-[10px] text-bone-600">{v.phone}</p> : null}
                    </td>
                    <td className="px-3 py-2.5">
                      <Badge tone="sky">{v.category || 'TRADERS'}</Badge>
                    </td>
                    <td className="num px-3 py-2.5 text-right text-bone-300">{num(v.credit)}</td>
                    <td className="num px-3 py-2.5 text-right text-bone-400">{num(v.debit)}</td>
                    <td
                      className={`num px-3 py-2.5 text-right font-semibold ${
                        v.balance < 0 ? 'text-ember-400' : v.balance > 0 ? 'text-jade-400' : 'text-bone-500'
                      }`}
                    >
                      {v.balance < 0 ? `(${num(Math.abs(v.balance))})` : num(v.balance)}
                    </td>
                    <td className="px-3 py-2.5 text-bone-500">{fmtDateShort(v.last_activity)}</td>
                    <td className="px-3 py-2.5 text-bone-400">{v.updated_by || v.created_by || '—'}</td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => setTxModal({ open: true, vendor: v, kind: 'purchase' })}
                          title="Purchase on credit"
                          className="rounded-lg border border-coal-750 p-1.5 text-fried-400 transition hover:border-fried-500/50 hover:bg-fried-500/10"
                        >
                          <ArrowUpRight size={13} />
                        </button>
                        <button
                          onClick={() => setTxModal({ open: true, vendor: v, kind: 'payment' })}
                          title="Pay vendor"
                          className="rounded-lg border border-coal-750 p-1.5 text-jade-400 transition hover:border-jade-500/50 hover:bg-jade-500/10"
                        >
                          <ArrowDownLeft size={13} />
                        </button>
                        <Link
                          to={`/vendors/${encodeURIComponent(v.name)}/statement`}
                          title="Statement"
                          className="rounded-lg border border-coal-750 p-1.5 text-bone-300 transition hover:border-fried-500/50 hover:text-fried-400"
                        >
                          <FileText size={13} />
                        </Link>
                        <button
                          onClick={() => setVendorModal({ open: true, vendor: v })}
                          title="Edit"
                          className="rounded-lg border border-coal-750 p-1.5 text-bone-400 transition hover:text-fried-400"
                        >
                          <Pencil size={13} />
                        </button>
                        {user?.role === 'admin' ? (
                          <button
                            onClick={() => remove(v)}
                            title="Delete"
                            className="rounded-lg border border-coal-750 p-1.5 text-bone-400 transition hover:border-ember-500/50 hover:text-ember-400"
                          >
                            <Trash2 size={13} />
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      <VendorModal
        open={vendorModal.open}
        vendor={vendorModal.vendor}
        categories={categories}
        onClose={() => setVendorModal({ open: false })}
        onSaved={() => {
          setVendorModal({ open: false });
          load();
        }}
      />
      <TxModal
        open={txModal.open}
        vendor={txModal.vendor}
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

function VendorModal({
  open,
  vendor,
  categories,
  onClose,
  onSaved,
}: {
  open: boolean;
  vendor?: any;
  categories: string[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [category, setCategory] = useState('TRADERS');
  const [phone, setPhone] = useState('');
  const [core, setCore] = useState(true);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setName(vendor?.name || '');
      setCode(vendor?.code || '');
      setCategory(vendor?.category || 'TRADERS');
      setPhone(vendor?.phone || '');
      setCore(vendor ? !!vendor.in_dashboard : true);
      setErr('');
    }
  }, [open, vendor]);

  const options = useMemo(() => {
    const set = new Set(categories);
    set.add(category);
    return Array.from(set).sort().map((c) => ({ value: c, label: c }));
  }, [categories, category]);

  const submit = async () => {
    if (!name.trim()) {
      setErr('Vendor name is required');
      return;
    }
    setBusy(true);
    try {
      if (vendor) {
        await api.put('/api/vendors', { id: vendor.id, name, code, category, phone, in_dashboard: core });
      } else {
        await api.post('/api/vendors', { name, code, category, phone, in_dashboard: core });
      }
      onSaved();
    } catch (e: any) {
      setErr(e.message || 'Could not save the vendor');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={vendor ? 'Edit vendor' : 'New vendor'}
      subtitle="Vendor categories drive the payables report"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={busy}>
            {busy ? <RefreshCw size={13} className="animate-spin" /> : null} Save vendor
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Vendor name">
          <TextInput value={name} onChange={setName} placeholder="e.g. ADEEL ANSARI" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Vendor ID" hint="Leave blank to auto-generate">
            <TextInput value={code} onChange={setCode} placeholder="V-000" />
          </Field>
          <Field label="Phone">
            <TextInput value={phone} onChange={setPhone} />
          </Field>
        </div>
        <Field label="Category">
          <Select value={category} onChange={setCategory} options={options} />
        </Field>
        <label className="flex items-center gap-2 text-xs text-bone-400">
          <input
            type="checkbox"
            checked={core}
            onChange={(e) => setCore(e.target.checked)}
            className="h-4 w-4 accent-[var(--color-fried-500)]"
          />
          Include in dashboard payables book
        </label>
        {err ? <p className="text-[11px] text-ember-400">{err}</p> : null}
      </div>
    </Modal>
  );
}

function TxModal({
  open,
  vendor,
  kind,
  onClose,
  onSaved,
}: {
  open: boolean;
  vendor?: any;
  kind: 'purchase' | 'payment';
  onClose: () => void;
  onSaved: () => void;
}) {
  const [date, setDate] = useState(todayDate());
  const [amount, setAmount] = useState(0);
  const [description, setDescription] = useState('');
  const [paidAsBill, setPaidAsBill] = useState(false);
  const [billNumber, setBillNumber] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setDate(todayDate());
      setAmount(0);
      setDescription(kind === 'purchase' ? 'Purchasing' : 'paid');
      setPaidAsBill(false);
      setBillNumber('');
      setErr('');
    }
  }, [open, kind]);

  const submit = async () => {
    if (!vendor) return;
    if (!amount || amount <= 0) {
      setErr('Enter an amount greater than zero');
      return;
    }
    if (kind === 'payment' && paidAsBill && !billNumber.trim()) {
      setErr('Bill number is required');
      return;
    }
    setBusy(true);
    try {
      await api.post('/api/vendor-transactions', {
        tx_date: date,
        party: vendor.name,
        description,
        debit: kind === 'payment' ? amount : 0,
        credit: kind === 'purchase' ? amount : 0,
        is_bill: kind === 'payment' && paidAsBill,
        bill_number: kind === 'payment' && paidAsBill ? billNumber.trim() : null,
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
      title={kind === 'purchase' ? 'Purchase on credit' : 'Payment to vendor'}
      subtitle={vendor ? `${vendor.name} · ${vendor.category || ''}` : ''}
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
        <Field label={kind === 'purchase' ? 'Purchase amount (PKR)' : 'Payment amount (PKR)'}>
          <NumberInput value={amount} onChange={setAmount} step={500} />
        </Field>
        <Field label="Description">
          <TextInput value={description} onChange={setDescription} />
        </Field>
        {kind === 'payment' ? (
          <>
            <label className="flex items-center gap-2 text-xs text-bone-400">
              <input
                type="checkbox"
                checked={paidAsBill}
                onChange={(e) => setPaidAsBill(e.target.checked)}
                className="h-4 w-4 accent-[var(--color-fried-500)]"
              />
              Paid as bill
            </label>
            {paidAsBill ? (
              <Field label="Bill number">
                <TextInput value={billNumber} onChange={setBillNumber} placeholder="Enter bill number" />
              </Field>
            ) : null}
          </>
        ) : null}
        {err ? <p className="text-[11px] text-ember-400">{err}</p> : null}
      </div>
    </Modal>
  );
}
