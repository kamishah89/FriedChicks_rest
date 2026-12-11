import { loadAll, customerStatement, vendorStatement } from '../lib/server/calc.js';
import { authorizeRequest } from '../lib/server/request-auth.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    const context = await authorizeRequest(req, res);
    if (!context) return;
    const { supabase } = context;

    if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
    const type = req.query.type === 'vendor' ? 'vendor' : 'customer';
    const name = req.query.name;
    if (!name) return res.status(400).json({ error: 'name is required' });
    const data = await loadAll(supabase);
    const payload = type === 'vendor' ? vendorStatement(data, name) : customerStatement(data, name);
    return res.status(200).json(payload);
  } catch (err) {
    console.error('statements error:', err);
    return res.status(500).json({ error: err.message });
  }
}
