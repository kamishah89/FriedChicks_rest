// Shared calculation engine — a faithful port of the Fried Chicks workbook formulas.
// Source workbook: "Fried Chicks Kot Momin" (Nov 2026), sheets:
//   DASHBOARD, DAILY CLOSING DATA, NOTE COUNT, Staff Attendance,
//   Customers, Customer Transactions, Customer Statement,
//   VENDOR, VENDOR Transactions, VENDOR Statement

export const norm = (s) =>
  (s === null || s === undefined ? '' : String(s)).trim().replace(/\s+/g, ' ').toLowerCase();

export const n = (v) => {
  if (v === null || v === undefined || v === '') return 0;
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};

export const isPresent = (st) => {
  const u = String(st || '').trim().toUpperCase();
  return u === 'P' || u === 'PRESENT';
};
export const isHalf = (st) => {
  const u = String(st || '').trim().toUpperCase();
  return u === 'H' || u === 'HD' || u === 'HALF' || u === 'HALF DAY';
};
/** Staff Attendance sheet: Present = 1.0 day, Half Day = 0.5 day, Absent = 0 */
export const attendanceFactor = (st) => (isPresent(st) ? 1 : isHalf(st) ? 0.5 : 0);

export const NOTE_DENOMS = [
  { key: 'd10', value: 10 },
  { key: 'd50', value: 50 },
  { key: 'd100', value: 100 },
  { key: 'd500', value: 500 },
  { key: 'd1000', value: 1000 },
  { key: 'd5000', value: 5000 },
];

export function noteTotal(note) {
  if (!note) return 0;
  return NOTE_DENOMS.reduce((sum, d) => sum + n(note[d.key]) * d.value, 0);
}

async function fetchTable(supabase, table, order) {
  // Supabase caps a response at 1000 rows per request, and the attendance
  // sheet grows past that once several periods are open — page through it.
  const PAGE = 1000;
  const out = [];
  for (let from = 0; ; from += PAGE) {
    let q = supabase.from(table).select('*').range(from, from + PAGE - 1);
    if (order) q = q.order(order[0], { ascending: order[1] !== 'desc' });
    const { data, error } = await q;
    if (error) throw new Error(`${table}: ${error.message}`);
    const rows = data || [];
    out.push(...rows);
    if (rows.length < PAGE) break;
  }
  return out;
}

export async function loadAll(supabase) {
  const [daily, notes, staff, attendance, salaryHistory, customers, customerTx, vendors, vendorTx, months] =
    await Promise.all([
      fetchTable(supabase, 'daily_closing', ['date', 'asc']),
      fetchTable(supabase, 'note_counts', ['date', 'asc']),
      fetchTable(supabase, 'staff_members', ['id', 'asc']),
      fetchTable(supabase, 'staff_attendance', ['id', 'asc']),
      fetchTable(supabase, 'staff_salary_history', ['effective_month', 'asc']),
      fetchTable(supabase, 'customers', ['id', 'asc']),
      fetchTable(supabase, 'customer_transactions', ['id', 'asc']),
      fetchTable(supabase, 'vendors', ['id', 'asc']),
      fetchTable(supabase, 'vendor_transactions', ['id', 'asc']),
      fetchTable(supabase, 'months', ['month', 'asc']),
    ]);
  return { daily, notes, staff, attendance, salaryHistory, customers, customerTx, vendors, vendorTx, months };
}

/* ------------------------------------------------------------------ *
 * Period (month) helpers
 * ------------------------------------------------------------------ */
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const monthOf = (date) => String(date || '').slice(0, 7);

export function salaryForMonth(history, staffId, month, fallback = 0) {
  let latest = null;
  for (const entry of history || []) {
    if (Number(entry.staff_id) !== Number(staffId) || entry.effective_month > month) continue;
    if (!latest || entry.effective_month > latest.effective_month) latest = entry;
  }
  return n(latest ? latest.salary : fallback);
}

export function monthLabel(month) {
  if (!month) return '';
  const [y, m] = month.split('-');
  return `${MONTH_NAMES[Number(m) - 1] || m} ${y}`;
}

/** All calendar dates of a YYYY-MM period */
export function monthDays(month) {
  if (!month || !/^\d{4}-\d{2}$/.test(month)) return [];
  const [y, m] = month.split('-').map(Number);
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`);
}

/** Last calendar date of a YYYY-MM period (e.g. 2026-11 -> 2026-11-30) */
export function monthEnd(month) {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m, 0));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
    d.getUTCDate(),
  ).padStart(2, '0')}`;
}

export function nextMonth(month) {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + 1, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** A month is closed once the owner finalises it; closed periods are read-only. */
export async function monthClosed(supabase, month) {
  if (!month) return false;
  const { data } = await supabase
    .from('months')
    .select('status')
    .eq('month', month)
    .maybeSingle();
  return data?.status === 'closed';
}

/* ------------------------------------------------------------------ *
 * Daily Closing (sheet: DAILY CLOSING DATA + NOTE COUNT)
 * ------------------------------------------------------------------ */
export function buildDailyRows(data) {
  const notesByDate = new Map(data.notes.map((x) => [x.date, x]));
  const staffById = new Map(data.staff.map((s) => [Number(s.id), s]));

  // Staff Attendance sheet row 33 -> SUMPRODUCT(salary * day fraction)
  const payroll = new Map();
  for (const a of data.attendance) {
    const m = staffById.get(Number(a.staff_id));
    if (!m) continue;
    const f = attendanceFactor(a.status);
    if (!f) continue;
    const salary = salaryForMonth(data.salaryHistory, m.id, monthOf(a.work_date), m.salary);
    payroll.set(a.work_date, (payroll.get(a.work_date) || 0) + salary * f);
  }

  // Customer Transactions col E (Credit -) = cash received from customers
  const custRecv = new Map();
  for (const t of data.customerTx) {
    const desc = String(t.description || '').toLowerCase();
    if (desc.includes('opening')) continue; // ledger opening entry, not a receipt
    custRecv.set(t.tx_date, (custRecv.get(t.tx_date) || 0) + n(t.credit));
  }

  // VENDOR Transactions col D (Debit +) = money paid to vendors
  const vendorPaid = new Map();
  const vendorBillPayments = new Map();
  for (const t of data.vendorTx) {
    vendorPaid.set(t.tx_date, (vendorPaid.get(t.tx_date) || 0) + n(t.debit));
    if (t.is_bill) {
      vendorBillPayments.set(t.tx_date, (vendorBillPayments.get(t.tx_date) || 0) + n(t.debit));
    }
  }

  return data.daily.map((r) => {
    const cash = noteTotal(notesByDate.get(r.date));
    // Cash Sale = Cash - Float Cash + AFTER CLOSING + Advances + Credit Receipts
    const cashSale =
      cash -
      n(r.float_cash) +
      n(r.after_closing) +
      n(r.advance_received) +
      n(r.credit_receipts);
    // Total online = Jazz Cash + Easy paisa + Bank + Card Swipe
    const totalOnline = n(r.jazz_cash) + n(r.easy_paisa) + n(r.bank) + n(r.card_swipe);
    // Salaries pulled live from the Staff Attendance sheet
    const salaries = payroll.get(r.date) || 0;
    // TOTAL EXPANSE = Salaries + Other Expanse + paid to vendor
    const totalExpense = salaries + n(r.other_expense) + n(r.paid_to_vendor);
    // Expected Closing Cash
    const expectedClosing =
      cashSale +
      totalOnline +
      n(r.credit_to_customer) +
      n(r.sale_return) +
      totalExpense +
      n(r.after_12);
    // Extra / (Short) = COMPUTER SALE - Expected Closing Cash
    const variance = n(r.computer_sale) - expectedClosing;
    // RECIVING CUSTOMER = SUMIFS(Customer Transactions credit, date)
    const receivedCustomer = custRecv.get(r.date) || 0;
    // PAYMENT = SUMIFS(VENDOR Transactions debit, date) + TOTAL EXPANSE - paid to vendor
    const payment = (vendorPaid.get(r.date) || 0) + totalExpense - n(r.paid_to_vendor);
    const billPayments = vendorBillPayments.get(r.date) || 0;

    // A day where nothing has been entered yet (only the carried float) is a
    // template day: it must not distort the period totals. Days that carry a
    // receipt or a supplier payment are never treated as empty.
    const isEmpty =
      n(r.computer_sale) === 0 &&
      cash === 0 &&
      totalOnline === 0 &&
      totalExpense === 0 &&
      n(r.advance_received) === 0 &&
      n(r.credit_receipts) === 0 &&
      n(r.credit_to_customer) === 0 &&
      n(r.sale_return) === 0 &&
      n(r.discount) === 0 &&
      receivedCustomer === 0 &&
      payment === 0;

    return {
      ...r,
      cash,
      is_empty: isEmpty,
      cash_sale: isEmpty ? 0 : cashSale,
      total_online: isEmpty ? 0 : totalOnline,
      salaries: isEmpty ? 0 : salaries,
      total_expense: isEmpty ? 0 : totalExpense,
      expected_closing: isEmpty ? 0 : expectedClosing,
      variance: isEmpty ? 0 : variance,
      received_customer: isEmpty ? 0 : receivedCustomer,
      payment: isEmpty ? 0 : payment,
      bill_payments: isEmpty ? 0 : billPayments,
    };
  });
}

export function dailyTotals(rows) {
  const keys = [
    'computer_sale', 'cash', 'float_cash', 'cash_sale', 'jazz_cash', 'easy_paisa', 'bank',
    'card_swipe', 'total_online', 'advance_received', 'credit_receipts', 'after_closing',
    'after_12', 'credit_to_customer', 'sale_return', 'discount', 'other_expense',
    'paid_to_vendor', 'salaries', 'total_expense', 'expected_closing', 'variance',
    'received_customer', 'payment', 'bill_payments',
  ];
  const totals = {};
  for (const k of keys) totals[k] = rows.reduce((s, r) => s + n(r[k]), 0);
  totals.days = rows.length;
  totals.net_profit = totals.computer_sale - totals.total_expense;
  return totals;
}

/* ------------------------------------------------------------------ *
 * Ledgers
 * ------------------------------------------------------------------ */
export function customerLedger(data) {
  const map = new Map();
  for (const c of data.customers) {
    map.set(norm(c.name), {
      customer: c, debit: 0, credit: 0, txCount: 0, lastActivity: null,
    });
  }
  for (const t of data.customerTx) {
    const k = norm(t.party);
    let e = map.get(k);
    if (!e) {
      e = { customer: null, debit: 0, credit: 0, txCount: 0, lastActivity: null };
      map.set(k, e);
    }
    e.debit += n(t.debit);
    e.credit += n(t.credit);
    e.txCount += 1;
    if (!e.lastActivity || t.tx_date > e.lastActivity) e.lastActivity = t.tx_date;
  }
  return data.customers.map((c) => {
    const e = map.get(norm(c.name)) || { debit: 0, credit: 0, txCount: 0, lastActivity: null };
    const balance = n(c.opening_balance) + e.debit - e.credit;
    return {
      ...c,
      debit: e.debit,
      credit: e.credit,
      balance,
      tx_count: e.txCount,
      last_activity: e.lastActivity,
    };
  });
}

export function vendorLedger(data) {
  const map = new Map();
  for (const v of data.vendors) {
    map.set(norm(v.name), { debit: 0, credit: 0, txCount: 0, lastActivity: null });
  }
  for (const t of data.vendorTx) {
    const k = norm(t.party);
    let e = map.get(k);
    if (!e) {
      e = { debit: 0, credit: 0, txCount: 0, lastActivity: null };
      map.set(k, e);
    }
    e.debit += n(t.debit);
    e.credit += n(t.credit);
    e.txCount += 1;
    if (!e.lastActivity || t.tx_date > e.lastActivity) e.lastActivity = t.tx_date;
  }
  return data.vendors.map((v) => {
    const e = map.get(norm(v.name)) || { debit: 0, credit: 0, txCount: 0, lastActivity: null };
    const balance = n(v.opening_balance) + e.debit - e.credit;
    return {
      ...v,
      debit: e.debit,
      credit: e.credit,
      balance,
      tx_count: e.txCount,
      last_activity: e.lastActivity,
    };
  });
}

/* ------------------------------------------------------------------ *
 * DASHBOARD sheet
 * ------------------------------------------------------------------ */
export function dashboardPayload(data, month) {
  let rows = buildDailyRows(data);
  if (month) rows = rows.filter((r) => monthOf(r.date) === month);
  const totals = dailyTotals(rows);
  const period = data.months.find((m) => m.month === (month || '')) || null;

  const cust = customerLedger(data).filter((c) => c.in_dashboard);
  const vend = vendorLedger(data).filter((v) => v.in_dashboard);

  const receivables = cust.reduce((s, c) => s + c.balance, 0);
  const payables = vend.reduce((s, v) => s + v.balance, 0); // negative => we owe
  const payablesAbs = Math.abs(payables);
  const positiveCustomers = cust.filter((c) => c.balance > 0).length;
  const negativeVendors = vend.filter((v) => v.balance < 0).length;

  // Top debtor = largest trade receivable (staff meal accounts excluded)
  const tradeCustomers = cust.filter((c) => String(c.address || '').toUpperCase() !== 'STAFF');
  const topCustomer =
    [...(tradeCustomers.length ? tradeCustomers : cust)].sort((a, b) => b.balance - a.balance)[0] || null;
  const topVendor = [...vend].sort((a, b) => a.balance - b.balance)[0] || null;

  const sales = totals.computer_sale || 1;

  const paymentChannels = [
    { label: 'Cash Sales', key: 'cash_sale', type: 'Direct Counter', color: '#F5A524' },
    { label: 'EasyPaisa', key: 'easy_paisa', type: 'Mobile Wallet', color: '#34D399' },
    { label: 'Bank Transfer', key: 'bank', type: 'Digital Bank', color: '#60A5FA' },
    { label: 'JazzCash', key: 'jazz_cash', type: 'Mobile Wallet', color: '#A78BFA' },
    { label: 'Card Swipe (POS)', key: 'card_swipe', type: 'POS Terminal', color: '#F472B6' },
    { label: 'Credit Sales', key: 'credit_to_customer', type: 'Credit Account', color: '#FB7185' },
  ].map((c) => ({
    ...c,
    amount: totals[c.key] || 0,
    share: sales ? (totals[c.key] || 0) / sales : 0,
  }));

  const expenseCategories = [
    { label: 'Staff Salaries', source: 'Staff Attendance & Payroll', type: 'Fixed Payroll', amount: totals.salaries, color: '#F5A524' },
    { label: 'Operating Expenses', source: 'Store Ops, Utilities & Supplies', type: 'Variable Ops', amount: totals.other_expense, color: '#FB923C' },
    { label: 'Sales Returns', source: 'Order Corrections & Refunds', type: 'Deductions', amount: totals.sale_return, color: '#FB7185' },
    { label: 'Discounts Given', source: 'Promotions & Customer Concessions', type: 'Deductions', amount: totals.discount, color: '#F472B6' },
    { label: 'Advance Received', source: 'Customer Prepayments & Bookings', type: 'Advances', amount: totals.advance_received, color: '#60A5FA' },
    { label: 'Credit Receipts (In)', source: 'Cash Inflow from Customer Debts', type: 'Recoveries', amount: totals.credit_receipts, color: '#34D399' },
    { label: 'Total Operating Cost', source: 'Salaries + Direct Store Expenses', type: 'Total Cost', amount: totals.total_expense, color: '#E2542B' },
  ].map((c) => ({ ...c, pct: sales ? c.amount / sales : 0 }));

  const coverage = payablesAbs ? receivables / payablesAbs : 0;
  const workingCapital = receivables - payablesAbs;

  return {
    month: month || 'all',
    month_label: month ? monthLabel(month) : 'All Months',
    month_status: period ? period.status : null,
    month_closed_at: period ? period.closed_at : null,
    month_opening_cash: period ? n(period.opening_cash) : 0,
    month_closing_cash: period ? n(period.closing_cash) : 0,
    totals,
    kpis: {
      total_sales: totals.computer_sale,
      total_expenses: totals.payment - totals.bill_payments,
      net_profit: totals.net_profit,
      operating_cost: totals.total_expense,
      total_salaries: totals.salaries,
      receivables,
      payables: payablesAbs,
      month_end_cash: totals.expected_closing,
      cash_variance: totals.variance,
      credit_sales: totals.credit_to_customer,
      credit_receipts: totals.credit_receipts,
      received_from_customers: totals.received_customer,
      total_online: totals.total_online,
      cash_sale: totals.cash_sale,
      discount: totals.discount,
      sale_return: totals.sale_return,
      other_expense: totals.other_expense,
      advance_received: totals.advance_received,
      paid_to_vendor: totals.paid_to_vendor,
      margin: totals.computer_sale ? totals.net_profit / totals.computer_sale : 0,
      cost_ratio: totals.computer_sale ? totals.total_expense / totals.computer_sale : 0,
    },
    payment_channels: paymentChannels,
    expense_categories: expenseCategories,
    receivables: {
      active_accounts: cust.length,
      total: receivables,
      positive_accounts: positiveCustomers,
      positive_pct: cust.length ? positiveAccountsPct(positiveCustomers, cust.length) : 0,
      top: topCustomer
        ? { name: topCustomer.name, code: topCustomer.code, amount: topCustomer.balance, pct: receivables ? topCustomer.balance / receivables : 0 }
        : null,
      monthly_credit_sales: totals.credit_to_customer,
      net_exposure: receivables - totals.credit_receipts,
    },
    payables: {
      active_accounts: vend.length,
      total: payablesAbs,
      negative_accounts: negativeVendors,
      negative_pct: vend.length ? negativeVendors / vend.length : 0,
      top: topVendor
        ? { name: topVendor.name, code: topVendor.code, category: topVendor.category, amount: Math.abs(topVendor.balance), pct: payablesAbs ? Math.abs(topVendor.balance) / payablesAbs : 0 }
        : null,
      liquidity_status: receivables >= payablesAbs ? 'Asset Surplus' : 'Payables Exceed',
      coverage,
      working_capital: workingCapital,
      working_capital_pct: receivables ? workingCapital / receivables : 0,
      month_end_cash: totals.expected_closing,
      cash_variance: totals.variance,
    },
    daily: rows.map((r) => ({
      date: r.date,
      sales: r.computer_sale,
      expense: r.total_expense,
      profit: r.computer_sale - r.total_expense,
      cash: r.cash_sale,
      online: r.total_online,
      expected: r.expected_closing,
      variance: r.variance,
      status: r.status,
    })),
    staff: {
      headcount: data.staff.length,
      month_payroll: totals.salaries,
    },
  };
}

const positiveAccountsPct = (positive, total) => positive / total;

/* ------------------------------------------------------------------ *
 * Statements (Customer Statement / VENDOR Statement sheets)
 * ------------------------------------------------------------------ */
export function customerStatement(data, name) {
  const key = norm(name);
  const master = data.customers.find((c) => norm(c.name) === key) || null;
  const rows = data.customerTx
    .filter((t) => norm(t.party) === key)
    .slice()
    .sort((a, b) => (a.tx_date < b.tx_date ? -1 : a.tx_date > b.tx_date ? 1 : a.id - b.id));
  let running = master ? n(master.opening_balance) : 0;
  let debit = 0;
  let credit = 0;
  const lines = rows.map((t) => {
    running += n(t.debit) - n(t.credit);
    debit += n(t.debit);
    credit += n(t.credit);
    return {
      id: t.id,
      date: t.tx_date,
      description: t.description,
      debit: n(t.debit),
      credit: n(t.credit),
      running_balance: running,
      created_by: t.created_by,
      updated_by: t.updated_by,
    };
  });
  return {
    type: 'customer',
    found: !!master,
    party: master || { code: '', name, phone: '', address: '' },
    lines,
    totals: { debit, credit, balance: running },
  };
}

export function vendorStatement(data, name) {
  const key = norm(name);
  const master = data.vendors.find((v) => norm(v.name) === key) || null;
  const rows = data.vendorTx
    .filter((t) => norm(t.party) === key)
    .slice()
    .sort((a, b) => (a.tx_date < b.tx_date ? -1 : a.tx_date > b.tx_date ? 1 : a.id - b.id));
  let running = master ? n(master.opening_balance) : 0;
  let debit = 0;
  let credit = 0;
  const lines = rows.map((t) => {
    running += n(t.debit) - n(t.credit);
    debit += n(t.debit);
    credit += n(t.credit);
    return {
      id: t.id,
      date: t.tx_date,
      description: t.description,
      debit: n(t.debit),
      credit: n(t.credit),
      is_bill: Boolean(t.is_bill),
      bill_number: t.bill_number || '',
      running_balance: running,
      created_by: t.created_by,
      updated_by: t.updated_by,
    };
  });
  return {
    type: 'vendor',
    found: !!master,
    party: master || { code: '', name, category: '', phone: '' },
    lines,
    totals: { debit, credit, balance: running },
  };
}
