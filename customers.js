import { loadAll, customerLedger } from '../lib/server/calc.js';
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
      const ledger = customerLedger(data);
      const total = ledger.reduce((s, c) => s + c.balance, 0);
      const coreTotal = ledger.filter((c) => c.in_dashboard).reduce((s, c) => s + c.balance, 0);
      const trade = ledger.filter((c) => String(c.address || '').toUpperCase() !== 'STAFF');
      const top = [...(trade.length ? trade : ledger)].sort((a, b) => b.balance - a.balance)[0] || null;
      return res.status(200).json({
        customers: ledger,
        summary: {
          accounts: ledger.length,
          total_balance: total,
          dashboard_total: coreTotal,
          owing: ledger.filter((c) => c.balance > 0).length,
          credit: ledger.filter((c) => c.balance < 0).length,
          top: top ? { name: top.name, code: top.code, amount: top.balance } : null,
        },
      });
    }

    if (req.method === 'POST') {
      const { code, name, phone, address, in_dashboard } = req.body || {};
      if (!name || !String(name).trim()) return res.status(400).json({ error: 'Customer name is required' });
      // The ledger is keyed by account name, so duplicates would merge balances.
      const wanted = String(name).trim().toLowerCase();
      const { data: existing } = await supabase.from('customers').select('id,name');
      if ((existing || []).some((c) => String(c.name).trim().toLowerCase() === wanted)) {
        return res.status(400).json({ error: 'An account with this name already exists. Open it instead.' });
      }
      const { data, error } = await supabase
        .from('customers')
        .insert({
          code: code || `C-${Date.now().toString().slice(-4)}`,
          name: String(name).trim(),
          phone: phone || '',
          address: address || '',
          in_dashboard: in_dashboard === undefined ? true : !!in_dashboard,
        })
        .select()
        .single();
      if (error) throw error;
      return res.status(201).json(data);
    }

    if (req.method === 'PUT') {
      const { id, code, name, phone, address, in_dashboard } = req.body || {};
      if (!id) return res.status(400).json({ error: 'id is required' });
      const patch = {};
      if (code !== undefined) patch.code = code;
      if (name !== undefined) patch.name = String(name).trim();
      if (phone !== undefined) patch.phone = phone;
      if (address !== undefined) patch.address = address;
      if (in_dashboard !== undefined) patch.in_dashboard = !!in_dashboard;
      const { data, error } = await supabase
        .from('customers')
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
      const { error } = await supabase.from('customers').delete().eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('customers error:', err);
    return res.status(500).json({ error: err.message });
  }
}
