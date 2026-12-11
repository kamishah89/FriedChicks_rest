import { loadAll, buildDailyRows, dailyTotals, monthOf, monthClosed } from '../lib/server/calc.js';
import { authorizeRequest } from '../lib/server/request-auth.js';

const FIELDS = [
  'date', 'computer_sale', 'float_cash', 'jazz_cash', 'easy_paisa', 'bank', 'card_swipe',
  'advance_received', 'credit_receipts', 'after_closing', 'after_12', 'credit_to_customer',
  'sale_return', 'discount', 'other_expense', 'paid_to_vendor', 'status',
];

const NUMERIC = new Set([
  'computer_sale', 'float_cash', 'jazz_cash', 'easy_paisa', 'bank', 'card_swipe',
  'advance_received', 'credit_receipts', 'after_closing', 'after_12', 'credit_to_customer',
  'sale_return', 'discount', 'other_expense', 'paid_to_vendor',
]);

function pick(body) {
  const out = {};
  for (const f of FIELDS) {
    if (body[f] === undefined) continue;
    out[f] = NUMERIC.has(f) ? Number(body[f]) || 0 : body[f];
  }
  return out;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    const context = await authorizeRequest(req, res, req.method === 'DELETE' ? 'admin' : undefined);
    if (!context) return;
    const { supabase } = context;

    const data = await loadAll(supabase);
    const rows = buildDailyRows(data);

    if (req.method === 'GET') {
      const month = req.query.month && req.query.month !== 'all' ? req.query.month : null;
      const scoped = month ? rows.filter((r) => monthOf(r.date) === month) : rows;
      return res.status(200).json({
        rows: scoped,
        totals: dailyTotals(scoped),
        notes: month ? data.notes.filter((x) => monthOf(x.date) === month) : data.notes,
        staff: data.staff,
        months: data.months,
      });
    }

    if (req.method === 'PUT') {
      const { id, date, ...rest } = req.body || {};
      const payload = pick(rest);
      if (!id && !date) return res.status(400).json({ error: 'id or date is required' });
      // resolve the day first so the period lock is checked before any write
      let target = null;
      if (id) {
        const { data } = await supabase.from('daily_closing').select('*').eq('id', id).maybeSingle();
        target = data;
      } else {
        const { data } = await supabase.from('daily_closing').select('*').eq('date', date).maybeSingle();
        target = data;
      }
      if (!target) return res.status(404).json({ error: 'Closing day not found' });
      if (await monthClosed(supabase, monthOf(target.date))) {
        return res.status(403).json({ error: 'This period is closed. Reopen it before editing.' });
      }
      const { data: updated, error } = await supabase
        .from('daily_closing')
        .update(payload)
        .eq('id', target.id)
        .select()
        .single();
      if (error) throw error;
      return res.status(200).json(updated);
    }

    if (req.method === 'POST') {
      const { date, ...rest } = req.body || {};
      if (!date) return res.status(400).json({ error: 'date is required' });
      if (await monthClosed(supabase, monthOf(date))) {
        return res.status(403).json({ error: 'This period is closed. Reopen it before editing.' });
      }
      const payload = pick({ ...rest, date });
      const { data: existing } = await supabase
        .from('daily_closing')
        .select('id')
        .eq('date', date)
        .maybeSingle();
      if (existing) {
        if (await monthClosed(supabase, monthOf(date))) {
          return res.status(403).json({ error: 'This period is closed. Reopen it before editing.' });
        }
        const { data: updated, error } = await supabase
          .from('daily_closing')
          .update(payload)
          .eq('id', existing.id)
          .select()
          .single();
        if (error) throw error;
        return res.status(200).json(updated);
      }
      const { data: created, error } = await supabase
        .from('daily_closing')
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return res.status(201).json(created);
    }

    if (req.method === 'DELETE') {
      const { id, date } = req.body || {};
      if (date && (await monthClosed(supabase, monthOf(date)))) {
        return res.status(403).json({ error: 'This period is closed. Reopen it before editing.' });
      }
      let q = supabase.from('daily_closing').delete();
      q = id ? q.eq('id', id) : q.eq('date', date);
      const { error } = await q;
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('daily-closing error:', err);
    return res.status(500).json({ error: err.message });
  }
}
