import { loadAll, vendorLedger } from '../lib/server/calc.js';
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
      const data = await loadAll(supabase);
      const ledger = vendorLedger(data);
      const total = ledger.reduce((s, v) => s + v.balance, 0);
      const coreTotal = ledger.filter((v) => v.in_dashboard).reduce((s, v) => s + v.balance, 0);
      const top = [...ledger].sort((a, b) => a.balance - b.balance)[0] || null;
      const categories = Array.from(new Set(ledger.map((v) => v.category).filter(Boolean))).sort();
      return res.status(200).json({
        vendors: ledger,
        categories,
        summary: {
          accounts: ledger.length,
          total_balance: total,
          dashboard_total: Math.abs(coreTotal),
          payable: Math.abs(ledger.filter((v) => v.balance < 0).reduce((s, v) => s + v.balance, 0)),
          advance: ledger.filter((v) => v.balance > 0).reduce((s, v) => s + v.balance, 0),
          top: top ? { name: top.name, code: top.code, amount: Math.abs(top.balance) } : null,
        },
      });
    }

    if (req.method === 'POST') {
      const { code, name, category, phone, in_dashboard } = req.body || {};
      if (!name || !String(name).trim()) return res.status(400).json({ error: 'Vendor name is required' });
      // The ledger is keyed by vendor name, so duplicates would merge balances.
      const wanted = String(name).trim().toLowerCase();
      const { data: existing } = await supabase.from('vendors').select('id,name');
      if ((existing || []).some((v) => String(v.name).trim().toLowerCase() === wanted)) {
        return res.status(400).json({ error: 'A vendor with this name already exists. Open it instead.' });
      }
      const { data, error } = await supabase
        .from('vendors')
        .insert({
          code: code || `V-${Date.now().toString().slice(-4)}`,
          name: String(name).trim(),
          category: category || 'TRADERS',
          phone: phone || '',
          in_dashboard: in_dashboard === undefined ? true : !!in_dashboard,
        })
        .select()
        .single();
      if (error) throw error;
      return res.status(201).json(data);
    }

    if (req.method === 'PUT') {
      const { id, code, name, category, phone, in_dashboard } = req.body || {};
      if (!id) return res.status(400).json({ error: 'id is required' });
      const patch = {};
      if (code !== undefined) patch.code = code;
      if (name !== undefined) patch.name = String(name).trim();
      if (category !== undefined) patch.category = category;
      if (phone !== undefined) patch.phone = phone;
      if (in_dashboard !== undefined) patch.in_dashboard = !!in_dashboard;
      const { data, error } = await supabase
        .from('vendors')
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
      const { error } = await supabase.from('vendors').delete().eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('vendors error:', err);
    return res.status(500).json({ error: err.message });
  }
}
