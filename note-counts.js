import { NOTE_DENOMS, noteTotal, monthOf, monthClosed } from '../lib/server/calc.js';
import { authorizeRequest } from '../lib/server/request-auth.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    const context = await authorizeRequest(req, res, req.method === 'DELETE' ? 'admin' : undefined);
    if (!context) return;
    const { supabase } = context;

    if (req.method === 'GET') {
      let q = supabase.from('note_counts').select('*').order('date');
      if (req.query.date) q = q.eq('date', req.query.date);
      const { data, error } = await q;
      if (error) throw error;
      return res.status(200).json(
        (data || []).map((row) => ({ ...row, total: noteTotal(row) })),
      );
    }

    if (req.method === 'PUT' || req.method === 'POST') {
      const { date, ...rest } = req.body || {};
      if (!date) return res.status(400).json({ error: 'date is required' });
      if (await monthClosed(supabase, monthOf(date))) {
        return res.status(403).json({ error: 'This period is closed. Reopen it before editing.' });
      }
      const payload = { date };
      for (const d of NOTE_DENOMS) payload[d.key] = Number(rest[d.key]) || 0;
      const { data: existing } = await supabase
        .from('note_counts')
        .select('id')
        .eq('date', date)
        .maybeSingle();
      let saved;
      if (existing) {
        const { data, error } = await supabase
          .from('note_counts')
          .update(payload)
          .eq('id', existing.id)
          .select()
          .single();
        if (error) throw error;
        saved = data;
      } else {
        const { data, error } = await supabase
          .from('note_counts')
          .insert(payload)
          .select()
          .single();
        if (error) throw error;
        saved = data;
      }
      return res.status(200).json({ ...saved, total: noteTotal(saved) });
    }

    if (req.method === 'DELETE') {
      const { id, date } = req.body || {};
      if (date && (await monthClosed(supabase, monthOf(date)))) {
        return res.status(403).json({ error: 'This period is closed. Reopen it before editing.' });
      }
      let q = supabase.from('note_counts').delete();
      q = id ? q.eq('id', id) : q.eq('date', date);
      const { error } = await q;
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('note-counts error:', err);
    return res.status(500).json({ error: err.message });
  }
}
