import { monthOf, monthClosed } from '../lib/server/calc.js';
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
      let q = supabase.from('customer_transactions').select('*').order('tx_date', { ascending: false }).order('id');
      if (req.query.party) q = q.ilike('party', `%${req.query.party}%`);
      if (req.query.from) q = q.gte('tx_date', req.query.from);
      if (req.query.to) q = q.lte('tx_date', req.query.to);
      const { data, error } = await q;
      if (error) throw error;
      return res.status(200).json(data || []);
    }

    if (req.method === 'POST') {
      const { tx_date, party, description, debit, credit } = req.body || {};
      if (!tx_date || !party) return res.status(400).json({ error: 'date and customer are required' });
      if (await monthClosed(supabase, monthOf(tx_date))) {
        return res.status(403).json({ error: 'That date falls in a closed period and can no longer be edited.' });
      }
      const d = Number(debit) || 0;
      const c = Number(credit) || 0;
      if (!d && !c) return res.status(400).json({ error: 'Enter a debit or a credit amount' });
      const { data, error } = await supabase
        .from('customer_transactions')
        .insert({
          tx_date,
          party: String(party).trim(),
          description: description || '',
          debit: d,
          credit: c,
        })
        .select()
        .single();
      if (error) throw error;
      return res.status(201).json(data);
    }

    if (req.method === 'PUT') {
      const { id, tx_date, party, description, debit, credit } = req.body || {};
      if (!id) return res.status(400).json({ error: 'id is required' });
      const { data: current } = await supabase
        .from('customer_transactions')
        .select('tx_date')
        .eq('id', id)
        .maybeSingle();
      if (!current) return res.status(404).json({ error: 'Transaction not found' });
      if (await monthClosed(supabase, monthOf(tx_date || current.tx_date))) {
        return res.status(403).json({ error: 'That date falls in a closed period and can no longer be edited.' });
      }
      const patch = {};
      if (tx_date) patch.tx_date = tx_date;
      if (party !== undefined) patch.party = String(party).trim();
      if (description !== undefined) patch.description = description;
      if (debit !== undefined) patch.debit = Number(debit) || 0;
      if (credit !== undefined) patch.credit = Number(credit) || 0;
      const { data, error } = await supabase
        .from('customer_transactions')
        .update(patch)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return res.status(200).json(data);
    }

    if (req.method === 'DELETE') {
      const { id } = req.body || {};
      if (!id) return res.status(400).json({ error: 'id is required' });
      const { data: current } = await supabase
        .from('customer_transactions')
        .select('tx_date')
        .eq('id', id)
        .maybeSingle();
      if (current && (await monthClosed(supabase, monthOf(current.tx_date)))) {
        return res.status(403).json({ error: 'That entry belongs to a closed period and can no longer be removed.' });
      }
      const { error } = await supabase.from('customer_transactions').delete().eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('customer-transactions error:', err);
    return res.status(500).json({ error: err.message });
  }
}
