import { authorizeRequest } from '../lib/server/request-auth.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const context = await authorizeRequest(req, res, undefined, true);
    if (!context) return;
    return res.status(200).json(context.user);
  } catch (err) {
    console.error('auth-me error:', err);
    return res.status(500).json({ error: err.message });
  }
}
