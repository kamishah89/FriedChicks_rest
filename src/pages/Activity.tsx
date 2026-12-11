import { useCallback, useEffect, useState } from 'react';
import { History, RefreshCw } from 'lucide-react';
import { api } from '../lib/api';
import { Button, Card, CardHeader } from '../components/ui';

type ActivityRow = {
  id: number;
  actor_username: string;
  table_name: string;
  operation: 'INSERT' | 'UPDATE' | 'DELETE';
  record_id: string | null;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  created_at: string;
};

const LABELS: Record<string, string> = {
  months: 'Closing period',
  daily_closing: 'Daily closing',
  note_counts: 'Cash note count',
  staff_members: 'Staff member',
  staff_salary_history: 'Staff salary',
  staff_attendance: 'Attendance',
  customers: 'Customer account',
  customer_transactions: 'Customer transaction',
  vendors: 'Vendor account',
  vendor_transactions: 'Vendor transaction',
  app_users: 'App user',
};
const PAGE_SIZE = 100;

function rowDescription(row: ActivityRow) {
  const data = row.new_data || row.old_data || {};
  const name = data.name || data.party || data.username || data.date || data.work_date || data.tx_date;
  return name ? `${LABELS[row.table_name] || row.table_name} · ${String(name)}` : LABELS[row.table_name] || row.table_name;
}

export default function Activity() {
  const [rows, setRows] = useState<ActivityRow[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(true);

  const load = useCallback(async (offset = 0) => {
    setError('');
    setLoading(true);
    try {
      const next = await api.get(`/api/activity?limit=${PAGE_SIZE}&offset=${offset}`);
      setRows((current) => offset ? [...current, ...next] : next);
      setHasMore(next.length === PAGE_SIZE);
    } catch (err) {
      setError((err as Error).message || 'Could not load activity.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    api.get(`/api/activity?limit=${PAGE_SIZE}&offset=0`)
      .then((items) => {
        if (active) {
          setRows(items);
          setHasMore(items.length === PAGE_SIZE);
        }
      })
      .catch((err) => {
        if (active) setError((err as Error).message || 'Could not load activity.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <Card padded={false}>
      <div className="flex items-start justify-between gap-3 px-5 pt-5">
        <CardHeader
          title="Activity history"
          subtitle="Who changed which record, and when. Select a row to inspect the saved before/after values."
          icon={<History size={15} />}
        />
        <Button size="sm" variant="outline"         onClick={() => load(0)} disabled={loading}>
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Refresh
        </Button>
      </div>
      {error ? <p role="alert" className="px-5 pb-3 text-sm text-ember-400">{error}</p> : null}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-xs">
          <thead>
            <tr className="border-y border-coal-800 bg-coal-850/40 text-[9px] uppercase tracking-[0.1em] text-bone-600">
              <th className="px-5 py-2.5 font-medium">When</th>
              <th className="px-3 py-2.5 font-medium">User</th>
              <th className="px-3 py-2.5 font-medium">Action</th>
              <th className="px-3 py-2.5 font-medium">Record</th>
              <th className="px-5 py-2.5 font-medium">Details</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-b border-coal-850/70 align-top">
                <td className="whitespace-nowrap px-5 py-3 text-bone-500">{new Date(row.created_at).toLocaleString()}</td>
                <td className="px-3 py-3 font-medium text-bone-200">{row.actor_username}</td>
                <td className="px-3 py-3">
                  <span className={row.operation === 'DELETE' ? 'text-ember-400' : row.operation === 'INSERT' ? 'text-jade-400' : 'text-fried-400'}>
                    {row.operation.toLowerCase()}
                  </span>
                </td>
                <td className="px-3 py-3 text-bone-300">{rowDescription(row)}</td>
                <td className="px-5 py-3">
                  <details>
                    <summary className="cursor-pointer text-bone-500 hover:text-bone-200">View values</summary>
                    <div className="mt-2 grid gap-2 lg:grid-cols-2">
                      {row.old_data ? (
                        <pre className="max-h-64 overflow-auto rounded-lg bg-coal-850 p-2 text-[10px] text-bone-400">
                          Before: {JSON.stringify(row.old_data, null, 2)}
                        </pre>
                      ) : null}
                      {row.new_data ? (
                        <pre className="max-h-64 overflow-auto rounded-lg bg-coal-850 p-2 text-[10px] text-bone-400">
                          After: {JSON.stringify(row.new_data, null, 2)}
                        </pre>
                      ) : null}
                    </div>
                  </details>
                </td>
              </tr>
            ))}
            {!rows.length && !loading && !error ? (
              <tr><td colSpan={5} className="px-5 py-8 text-center text-bone-500">No changes have been recorded yet.</td></tr>
            ) : null}
          </tbody>
        </table>
      </div>
      {hasMore ? (
        <div className="border-t border-coal-800 px-5 py-3 text-center">
          <Button size="sm" variant="outline" onClick={() => load(rows.length)} disabled={loading}>
            {loading ? 'Loading…' : 'Load older activity'}
          </Button>
        </div>
      ) : null}
    </Card>
  );
}
