import { authorizeRequest } from '../lib/server/request-auth.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();

  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const context = await authorizeRequest(req, res);
    if (!context) return;
    const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 500);
    const requestedOffset = Number(req.query.offset);
    const offset = Number.isSafeInteger(requestedOffset) && requestedOffset > 0 ? requestedOffset : 0;
    const { data, error } = await context.supabase
      .from('activity_log')
      .select('id, actor_username, table_name, operation, record_id, old_data, new_data, created_at')
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(offset, offset + limit - 1);
    if (error) throw error;
    return res.status(200).json(data || []);
  } catch (err) {
    console.error('activity error:', err);
    return res.status(500).json({ error: err.message });
  }
}
