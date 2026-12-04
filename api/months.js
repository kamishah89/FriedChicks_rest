import supabase from './db-client.js';
import {
  loadAll,
  buildDailyRows,
  dailyTotals,
  monthDays,
  monthEnd,
  monthLabel,
  monthOf,
  nextMonth,
  n,
} from '../lib/server/calc.js';

const DEFAULT_FLOAT = 30000;
const MONTH_RE = /^\d{4}-\d{2}$/;

function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}

/**
 * Open a new closing period:
 *  - creates the months record (status: open)
 *  - seeds a closing row + note-count row for every day of the month
 *  - carries the previous month's closing cash and daily float forward
 */
async function openMonth(month) {
  const { data: existing } = await supabase
    .from('months')
    .select('*')
    .eq('month', month)
    .maybeSingle();
  if (existing) return existing;

  const { data: allMonths } = await supabase.from('months').select('*').order('month');
  const previous = (allMonths || []).filter((m) => m.month < month).pop() || null;

  let openingCash = 0;
  let floatCash = DEFAULT_FLOAT;
  if (previous) {
    const { data: prevRows } = await supabase
      .from('daily_closing')
      .select('*')
      .gte('date', `${previous.month}-01`)
      .lte('date', monthEnd(previous.month))
      .order('date');
    const last = (prevRows || []).slice(-1)[0];
    if (last) {
      floatCash = n(last.float_cash) || DEFAULT_FLOAT;
      openingCash = n(previous.closing_cash) || 0;
    }
  }

  const { data: created, error } = await supabase
    .from('months')
    .insert({
      month,
      label: monthLabel(month),
      status: 'open',
      opening_cash: openingCash,
      closing_cash: 0,
    })
    .select()
    .single();
  if (error) throw error;

  const days = monthDays(month);
  if (days.length) {
    const closingRows = days.map((date) => ({
      date,
      computer_sale: 0,
      float_cash: floatCash,
      jazz_cash: 0,
      easy_paisa: 0,
      bank: 0,
      card_swipe: 0,
      advance_received: 0,
      credit_receipts: 0,
      after_closing: 0,
      after_12: 0,
      credit_to_customer: 0,
      sale_return: 0,
      discount: 0,
      other_expense: 0,
      paid_to_vendor: 0,
      status: 'Open',
    }));
    const { error: cErr } = await supabase.from('daily_closing').insert(closingRows);
    if (cErr) throw cErr;

    const noteRows = days.map((date) => ({
      date,
      d10: 0,
      d50: 0,
      d100: 0,
      d500: 0,
      d1000: 0,
      d5000: 0,
    }));
    const { error: nErr } = await supabase.from('note_counts').insert(noteRows);
    if (nErr) throw nErr;

    // Staff attendance for every employee on every day of the new month is
    // created up-front, so the owner only marks P / H / A instead of adding
    // each day by hand.
    const { data: staffRows } = await supabase.from('staff_members').select('id').order('id');
    const attendanceRows = [];
    for (const s of staffRows || []) {
      for (const date of days) {
        attendanceRows.push({ staff_id: s.id, work_date: date, status: '' });
      }
    }
    for (let i = 0; i < attendanceRows.length; i += 400) {
      const { error: aErr } = await supabase
        .from('staff_attendance')
        .insert(attendanceRows.slice(i, i + 400));
      if (aErr) throw aErr;
    }
  }

  return created;
}

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    if (req.method === 'GET') {
      const data = await loadAll(supabase);
      const rows = buildDailyRows(data);
      const months = (data.months || []).map((m) => {
        const mr = rows.filter((r) => monthOf(r.date) === m.month);
        const t = dailyTotals(mr);
        return {
          ...m,
          label: m.label || monthLabel(m.month),
          stats: {
            sales: t.computer_sale,
            expense: t.total_expense,
            net: t.net_profit,
            salaries: t.salaries,
            expected: t.expected_closing,
            variance: t.variance,
            cash: t.cash,
            payment: t.payment,
            received: t.received_customer,
            days: mr.length,
            recorded_days: mr.filter(
              (r) => r.computer_sale > 0 || r.total_expense > 0 || r.cash > 0,
            ).length,
          },
        };
      });
      const openMonths = months.filter((m) => m.status === 'open');
      const active = openMonths.length
        ? openMonths[openMonths.length - 1].month
        : months.length
          ? months[months.length - 1].month
          : null;
      return res.status(200).json({ months, active });
    }

    if (req.method === 'POST') {
      const { month } = req.body || {};
      if (!month || !MONTH_RE.test(month)) {
        return res.status(400).json({ error: 'A valid month (YYYY-MM) is required' });
      }
      const created = await openMonth(month);
      return res.status(201).json(created);
    }

    if (req.method === 'PUT') {
      const { month, action, open_next } = req.body || {};
      if (!month || !MONTH_RE.test(month)) {
        return res.status(400).json({ error: 'A valid month (YYYY-MM) is required' });
      }

      const data = await loadAll(supabase);
      const rows = buildDailyRows(data).filter((r) => monthOf(r.date) === month);
      const t = dailyTotals(rows);

      if (action === 'reopen') {
        const { data: updated, error } = await supabase
          .from('months')
          .update({ status: 'open', closed_at: null })
          .eq('month', month)
          .select()
          .single();
        if (error) throw error;
        return res.status(200).json({ month: updated });
      }

      // close the period
      const snapshot = {
        sales: t.computer_sale,
        expense: t.total_expense,
        net: t.net_profit,
        salaries: t.salaries,
        expected: t.expected_closing,
        variance: t.variance,
        cash: t.cash,
        payment: t.payment,
        received: t.received_customer,
        days: rows.length,
        recorded_days: rows.filter(
          (r) => r.computer_sale > 0 || r.total_expense > 0 || r.cash > 0,
        ).length,
        closed_at: new Date().toISOString(),
      };

      const { data: closed, error } = await supabase
        .from('months')
        .update({
          status: 'closed',
          closed_at: snapshot.closed_at,
          closing_cash: t.expected_closing,
          totals: snapshot,
        })
        .eq('month', month)
        .select()
        .single();
      if (error) throw error;

      // finalise every day of the period
      await supabase
        .from('daily_closing')
        .update({ status: 'Closed' })
        .gte('date', `${month}-01`)
        .lte('date', monthEnd(month));

      let opened = null;
      if (open_next) {
        opened = await openMonth(nextMonth(month));
      }

      return res.status(200).json({ month: closed, opened, snapshot });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('months error:', err);
    return res.status(500).json({ error: err.message });
  }
}
