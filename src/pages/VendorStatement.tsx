import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Printer, ArrowLeft, Drumstick, Store, Pencil, Trash2, Plus } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../contexts/useAuth';
import { PKR, num, fmtDate } from '../lib/format';
import { Button, Spinner, ErrorBanner } from '../components/ui';
import { TransactionEditor, type LedgerTransaction } from '../components/TransactionEditor';
import { NewPartyTransaction } from '../components/NewPartyTransaction';

export default function VendorStatement() {
  const { user } = useAuth();
  const { name = '' } = useParams();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [selectedTransaction, setSelectedTransaction] = useState<LedgerTransaction | null>(null);
  const [newTransactionOpen, setNewTransactionOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const d = await api.get(`/api/statements?type=vendor&name=${encodeURIComponent(name)}`);
      setData(d);
    } catch (e: any) {
      setError(e.message || 'Could not load the statement');
    } finally {
      setLoading(false);
    }
  }, [name]);

  const removeTransaction = async (transaction: LedgerTransaction) => {
    if (!window.confirm(`Delete this transaction dated ${fmtDate(transaction.date)}?`)) return;
    setActionError('');
    try {
      await api.del('/api/vendor-transactions', { id: transaction.id });
      await load();
    } catch (e: unknown) {
      setActionError(e instanceof Error ? e.message : 'Could not delete the transaction');
    }
  };

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <Spinner label="Building vendor statement" />;
  if (error) return <ErrorBanner message={error} onRetry={load} />;
  if (!data) return null;

  const p = data.party || {};
  const t = data.totals || {};

  if (!data.found && (!data.lines || data.lines.length === 0)) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl border border-coal-700 bg-coal-900 text-bone-500">
          <Store size={22} />
        </div>
        <h2 className="font-display text-lg font-semibold text-bone-50">Vendor not found</h2>
        <p className="mt-2 text-sm text-bone-500">
          There is no vendor account called “{name}”. It may have been renamed or removed.
        </p>
        <Link
          to="/vendors"
          className="mt-6 inline-block rounded-xl bg-fried-400 px-4 py-2.5 text-sm font-medium text-coal-950 transition hover:bg-fried-300"
        >
          Back to vendor ledger
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/vendors"
          className="inline-flex items-center gap-1.5 text-xs text-bone-400 transition hover:text-fried-400"
        >
          <ArrowLeft size={13} /> Back to vendor ledger
        </Link>
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={() => setNewTransactionOpen(true)}>
            <Plus size={13} /> New transaction
          </Button>
          <Button size="sm" variant="outline" onClick={() => window.print()}>
            <Printer size={13} /> Print statement
          </Button>
        </div>
      </div>
      {actionError ? <ErrorBanner message={actionError} /> : null}

      <div className="print-area rounded-2xl border border-coal-750/70 bg-coal-900/70 p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-coal-750 pb-5">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-fried-400 to-ember-500 text-coal-950">
              <Drumstick size={20} />
            </div>
            <div>
              <p className="font-display text-lg font-bold uppercase tracking-[0.18em] text-bone-50">
                Fried-Chicks
              </p>
              <p className="text-[10px] uppercase tracking-[0.18em] text-bone-500">
                Fast Food &amp; Family Restaurant · Kot Momin
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="font-display text-sm font-semibold uppercase tracking-[0.2em] text-fried-400">
              Vendor Statement
            </p>
            <p className="text-[11px] text-bone-500">Generated {fmtDate(new Date().toISOString().slice(0, 10))}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-x-6 gap-y-3 border-b border-coal-800 py-5 sm:grid-cols-4">
          <Meta label="Vendor Name" value={p.name} />
          <Meta label="Vendor ID" value={p.code || '—'} />
          <Meta label="Categorie" value={p.category || '—'} />
          <Meta label="Phone" value={p.phone || '—'} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div>
            <p className="text-[10px] uppercase tracking-[0.16em] text-bone-600">Running balance (payable)</p>
            <p className="num text-2xl font-semibold text-fried-400">{PKR(Math.abs(t.balance))}</p>
          </div>
          <div className="flex gap-6 text-right">
            <div>
              <p className="text-[10px] uppercase tracking-[0.16em] text-bone-600">Total debit (paid)</p>
              <p className="num text-sm text-bone-100">{PKR(t.debit)}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.16em] text-bone-600">Total credit (purchased)</p>
              <p className="num text-sm text-bone-100">{PKR(t.credit)}</p>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto scroll-thin">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead>
              <tr className="border-y border-coal-700 text-[9px] uppercase tracking-[0.12em] text-bone-500">
                <th className="py-2.5 pr-3 font-medium">Date</th>
                <th className="px-3 py-2.5 font-medium">Description</th>
                <th className="px-3 py-2.5 text-right font-medium">Debit (+)</th>
                <th className="px-3 py-2.5 text-right font-medium">Credit (−)</th>
                <th className="px-3 py-2.5 text-right font-medium">Running balance</th>
                <th className="px-3 py-2.5 font-medium">Last changed by</th>
                <th className="no-print px-3 py-2.5 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.lines.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-bone-500">
                    No transactions recorded for this vendor.
                  </td>
                </tr>
              ) : (
                data.lines.map((l: any) => (
                  <tr key={l.id} className="border-b border-coal-850/70">
                    <td className="py-2.5 pr-3 text-bone-300">{fmtDate(l.date)}</td>
                    <td className="px-3 py-2.5 text-bone-200">
                      {l.description || '—'}
                      {l.is_bill ? (
                        <span className="ml-2 text-[10px] text-sky-300">Bill {l.bill_number}</span>
                      ) : null}
                    </td>
                    <td className="num px-3 py-2.5 text-right text-jade-400">
                      {l.debit ? num(l.debit) : ''}
                    </td>
                    <td className="num px-3 py-2.5 text-right text-bone-100">
                      {l.credit ? num(l.credit) : ''}
                    </td>
                    <td className="num px-3 py-2.5 text-right font-medium text-bone-100">
                      {num(l.running_balance)}
                    </td>
                    <td className="px-3 py-2.5 text-bone-400">{l.updated_by || l.created_by || '—'}</td>
                    <td className="no-print px-3 py-2.5">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => setSelectedTransaction(l)}
                          title="Edit transaction"
                          aria-label="Edit transaction"
                          className="rounded-lg border border-coal-750 p-1.5 text-bone-400 transition hover:text-fried-400"
                        >
                          <Pencil size={13} />
                        </button>
                        {user?.role === 'admin' ? (
                          <button
                            onClick={() => removeTransaction(l)}
                            title="Delete transaction"
                            aria-label="Delete transaction"
                            className="rounded-lg border border-coal-750 p-1.5 text-bone-400 transition hover:border-ember-500/50 hover:text-ember-400"
                          >
                            <Trash2 size={13} />
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-coal-700 text-[10px] uppercase tracking-[0.12em] text-bone-400">
                <td colSpan={2} className="py-3 font-semibold text-bone-200">
                  Total
                </td>
                <td className="num px-3 py-3 text-right text-jade-400">{num(t.debit)}</td>
                <td className="num px-3 py-3 text-right text-bone-100">{num(t.credit)}</td>
                <td className="num px-3 py-3 text-right font-semibold text-fried-400">{num(t.balance)}</td>
                <td />
                <td className="no-print" />
              </tr>
            </tfoot>
          </table>
        </div>

        <p className="mt-6 text-center text-[10px] uppercase tracking-[0.2em] text-bone-600">
          Fried-Chicks · Fast Food &amp; Family Restaurant · Kot Momin
        </p>
      </div>
      {selectedTransaction ? (
        <TransactionEditor
          key={selectedTransaction.id}
          type="vendor"
          party={p.name || name}
          transaction={selectedTransaction}
          onClose={() => setSelectedTransaction(null)}
          onSaved={async () => {
            setSelectedTransaction(null);
            setActionError('');
            await load();
          }}
        />
      ) : null}
      {newTransactionOpen ? (
        <NewPartyTransaction
          partyType="vendor"
          initialParty={p.name || name}
          onClose={() => setNewTransactionOpen(false)}
          onSaved={load}
        />
      ) : null}
    </div>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-[0.16em] text-bone-600">{label}</p>
      <p className="mt-0.5 truncate text-sm font-medium text-bone-100">{value}</p>
    </div>
  );
}
