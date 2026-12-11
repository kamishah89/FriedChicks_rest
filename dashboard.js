import { loadAll, dashboardPayload } from '../lib/server/calc.js';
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
    const data = await loadAll(supabase);
    const month = req.query.month && req.query.month !== 'all' ? req.query.month : null;
    return res.status(200).json(dashboardPayload(data, month));
  } catch (err) {
    console.error('dashboard error:', err);
    return res.status(500).json({ error: err.message });
  }
}
