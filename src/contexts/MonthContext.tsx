import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';

export type MonthStats = {
  sales: number;
  expense: number;
  net: number;
  salaries: number;
  expected: number;
  variance: number;
  cash: number;
  payment: number;
  received: number;
  days: number;
  recorded_days: number;
};

export type MonthRow = {
  id: number;
  month: string;
  label: string;
  status: 'open' | 'closed';
  opening_cash: number;
  closing_cash: number;
  closed_at: string | null;
  stats: MonthStats;
};

type Ctx = {
  months: MonthRow[];
  active: string;
  activeMonth: MonthRow | null;
  isClosed: boolean;
  hasClosedPeriod: boolean;
  loading: boolean;
  error: string;
  setActive: (month: string) => void;
  reload: () => Promise<void>;
  closeMonth: (month: string, openNext: boolean) => Promise<any>;
  reopenMonth: (month: string) => Promise<any>;
  openMonth: (month: string) => Promise<any>;
};

const MonthContext = createContext<Ctx>({
  months: [],
  active: '',
  activeMonth: null,
  isClosed: false,
  hasClosedPeriod: false,
  loading: true,
  error: '',
  setActive: () => {},
  reload: async () => {},
  closeMonth: async () => null,
  reopenMonth: async () => null,
  openMonth: async () => null,
});

const STORAGE_KEY = 'fried-chicks-active-month';

export function MonthProvider({ children }: { children: React.ReactNode }) {
  const [months, setMonths] = useState<MonthRow[]>([]);
  const [active, setActiveState] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    setError('');
    try {
      const d = await api.get('/api/months');
      const list: MonthRow[] = d.months || [];
      setMonths(list);
      const stored = localStorage.getItem(STORAGE_KEY);
      const valid = list.some((m) => m.month === stored);
      const next = valid
        ? (stored as string)
        : d.active || list[list.length - 1]?.month || '';
      setActiveState(next);
      if (next) localStorage.setItem(STORAGE_KEY, next);
    } catch (e: any) {
      setError(e.message || 'Could not load the closing periods');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const setActive = (month: string) => {
    setActiveState(month);
    localStorage.setItem(STORAGE_KEY, month);
  };

  const closeMonth = async (month: string, openNext: boolean) => {
    const res = await api.put('/api/months', { month, action: 'close', open_next: openNext });
    await reload();
    if (openNext && res?.opened?.month) setActive(res.opened.month);
    return res;
  };

  const reopenMonth = async (month: string) => {
    const res = await api.put('/api/months', { month, action: 'reopen' });
    await reload();
    return res;
  };

  const openMonth = async (month: string) => {
    const res = await api.post('/api/months', { month });
    await reload();
    setActive(month);
    return res;
  };

  const activeMonth = months.find((m) => m.month === active) || null;
  const hasClosedPeriod = months.some((m) => m.status === 'closed');

  return (
    <MonthContext.Provider
      value={{
        months,
        active,
        activeMonth,
        isClosed: activeMonth?.status === 'closed',
        hasClosedPeriod,
        loading,
        error,
        setActive,
        reload,
        closeMonth,
        reopenMonth,
        openMonth,
      }}
    >
      {children}
    </MonthContext.Provider>
  );
}

export const useMonths = () => useContext(MonthContext);
