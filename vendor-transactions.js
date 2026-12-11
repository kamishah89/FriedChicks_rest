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
      let q = supabase.from('vendor_transactions').select('*').order('tx_date', { ascending: false }).order('id');
      if (req.query.party) q = q.ilike('party', `%${req.query.party}%`);
      if (req.query.from) q = q.gte('tx_date', req.query.from);
      if (req.query.to) q = q.lte('tx_date', req.query.to);
      const { data, error } = await q;
      if (error) throw error;
      return res.status(200).json(data || []);
    }

    if (req.method === 'POST') {
      const { tx_date, party, description, debit, credit, is_bill, bill_number } = req.body || {};
      if (!tx_date || !party) return res.status(400).json({ error: 'date and vendor are required' });
      if (await monthClosed(supabase, monthOf(tx_date))) {
        return res.status(403).json({ error: 'That date falls in a closed period and can no longer be edited.' });
      }
      const d = Number(debit) || 0;
      const c = Number(credit) || 0;
      if (!d && !c) return res.status(400).json({ error: 'Enter a purchase or a payment amount' });
      if (is_bill && d <= 0) return res.status(400).json({ error: 'Only a vendor debit can be marked as a bill' });
      if (is_bill && !String(bill_number || '').trim()) {
        return res.status(400).json({ error: 'Bill number is required' });
      }
      const { data, error } = await supabase
        .from('vendor_transactions')
        .insert({
          tx_date,
          party: String(party).trim(),
          description: description || '',
          debit: d,
          credit: c,
          is_bill: Boolean(is_bill),
          bill_number: is_bill ? String(bill_number).trim() : null,
        })
        .select()
        .single();
      if (error) throw error;
      return res.status(201).json(data);
    }

    if (req.method === 'PUT') {
      const { id, tx_date, party, description, debit, credit, is_bill, bill_number } = req.body || {};
      if (!id) return res.status(400).json({ error: 'id is required' });
      const { data: current, error: currentError } = await supabase
        .from('vendor_transactions')
        .select('tx_date,debit,is_bill,bill_number')
        .eq('id', id)
        .maybeSingle();
      if (currentError) throw currentError;
      if (!current) return res.status(404).json({ error: 'Transaction not found' });
      if (await monthClosed(supabase, monthOf(tx_date || current.tx_date))) {
        return res.status(403).json({ error: 'That date falls in a closed period and can no longer be edited.' });
      }
      const nextDebit = debit === undefined ? Number(current.debit) || 0 : Number(debit) || 0;
      const nextIsBill = is_bill === undefined ? Boolean(current.is_bill) : Boolean(is_bill);
      const nextBillNumber = bill_number === undefined ? current.bill_number : bill_number;
      if (nextIsBill && nextDebit <= 0) {
        return res.status(400).json({ error: 'Only a vendor debit can be marked as a bill' });
      }
      if (nextIsBill && !String(nextBillNumber || '').trim()) {
        return res.status(400).json({ error: 'Bill number is required' });
      }
      const patch = {};
      if (tx_date) patch.tx_date = tx_date;
      if (party !== undefined) patch.party = String(party).trim();
      if (description !== undefined) patch.description = description;
      if (debit !== undefined) patch.debit = Number(debit) || 0;
      if (credit !== undefined) patch.credit = Number(credit) || 0;
      if (is_bill !== undefined || debit !== undefined || bill_number !== undefined) {
        patch.is_bill = nextIsBill;
        patch.bill_number = nextIsBill ? String(nextBillNumber).trim() : null;
      }
      const { data, error } = await supabase
        .from('vendor_transactions')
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
        .from('vendor_transactions')
        .select('tx_date')
        .eq('id', id)
        .maybeSingle();
      if (current && (await monthClosed(supabase, monthOf(current.tx_date)))) {
        return res.status(403).json({ error: 'That entry belongs to a closed period and can no longer be removed.' });
      }
      const { error } = await supabase.from('vendor_transactions').delete().eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('vendor-transactions error:', err);
    return res.status(500).json({ error: err.message });
  }
}
