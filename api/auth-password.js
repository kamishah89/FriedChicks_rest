import supabase from './db-client.js';
import { authorizeRequest } from '../lib/server/request-auth.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const context = await authorizeRequest(req, res, undefined, true);
    if (!context) return;
    const { password } = req.body || {};
    if (typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters.' });
    }

    const { error: passwordError } = await supabase.auth.admin.updateUserById(context.user.user_id, {
      password,
    });
    if (passwordError) throw passwordError;

    const { data, error } = await context.supabase
      .from('app_users')
      .update({ must_change_password: false })
      .eq('user_id', context.user.user_id)
      .select('user_id, username, role, must_change_password')
      .single();
    if (error) throw error;
    return res.status(200).json(data);
  } catch (err) {
    console.error('auth-password error:', err);
    return res.status(500).json({ error: err.message });
  }
}
