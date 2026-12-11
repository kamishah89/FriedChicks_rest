export const PKR = (v: number | null | undefined, opts?: { sign?: boolean; compact?: boolean }) => {
  const value = Number(v) || 0;
  const sign = opts?.sign ? (value < 0 ? '-' : '+') : value < 0 ? '-' : '';
  const abs = Math.abs(value);
  const formatted = opts?.compact
    ? new Intl.NumberFormat('en-PK', { notation: 'compact', maximumFractionDigits: 1 }).format(abs)
    : new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 }).format(Math.round(abs));
  return `${sign}PKR ${formatted}`;
};

export const num = (v: number | null | undefined) =>
  new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 }).format(Math.round(Number(v) || 0));

export const pct = (v: number | null | undefined, digits = 1) =>
  `${((Number(v) || 0) * 100).toFixed(digits)}%`;

export const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export const fmtDate = (d?: string | null) => {
  if (!d) return '—';
  const dt = new Date(`${String(d).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return String(d);
  return `${String(dt.getDate()).padStart(2, '0')} ${MONTHS[dt.getMonth()]} ${dt.getFullYear()}`;
};

export const fmtDateShort = (d?: string | null) => {
  if (!d) return '—';
  const dt = new Date(`${String(d).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return String(d);
  return `${String(dt.getDate()).padStart(2, '0')} ${MONTHS[dt.getMonth()]}`;
};

export const weekday = (d?: string | null) => {
  if (!d) return '';
  const dt = new Date(`${String(d).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleDateString('en-US', { weekday: 'short' });
};

export const monthLabel = (m?: string | null) => {
  if (!m || m === 'all') return 'All Months';
  const [y, mo] = m.split('-');
  const idx = Number(mo) - 1;
  return `${MONTHS[idx] || mo} ${y}`;
};

/** Last calendar date of a YYYY-MM period, e.g. 2026-11 -> 2026-11-30 */
export const monthEndDate = (m?: string | null) => {
  if (!m || !/^\d{4}-\d{2}$/.test(m)) return new Date().toISOString().slice(0, 10);
  const [y, mo] = m.split('-').map(Number);
  const d = new Date(Date.UTC(y, mo, 0));
  return d.toISOString().slice(0, 10);
};

export const todayDate = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};
