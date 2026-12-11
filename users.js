import supabase from './db-client.js';
import { authorizeRequest } from '../lib/server/request-auth.js';
import { normalizeUsername, validUsername, loginEmail } from '../lib/auth.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    const context = await authorizeRequest(req, res, 'admin');
    if (!context) return;
    const { user, supabase: actorDb } = context;

    if (req.method === 'GET') {
      const { data, error } = await actorDb
        .from('app_users')
        .select('user_id, username, role, created_at, created_by')
        .order('created_at');
      if (error) throw error;
      return res.status(200).json(data || []);
    }

    if (req.method === 'POST') {
      const { username: suppliedUsername, password } = req.body || {};
      const username = normalizeUsername(suppliedUsername);
      if (!validUsername(username)) {
        return res.status(400).json({
          error: 'Username must be 3-30 characters and use letters, numbers, dot, underscore, or hyphen.',
        });
      }
      if (typeof password !== 'string' || password.length < 8) {
        return res.status(400).json({ error: 'Temporary password must be at least 8 characters.' });
      }

      const { data: createdAuth, error: authError } = await supabase.auth.admin.createUser({
        email: loginEmail(username),
        password,
        email_confirm: true,
        user_metadata: { username },
      });
      if (authError) {
        if (authError.message.toLowerCase().includes('already')) {
          return res.status(409).json({ error: 'That username is already in use.' });
        }
        throw authError;
      }

      const { data, error } = await actorDb
        .from('app_users')
        .insert({
          user_id: createdAuth.user.id,
          username,
          role: 'user',
          must_change_password: true,
          created_by: user.username,
        })
        .select('user_id, username, role, created_at, created_by')
        .single();
      if (error) {
        const { error: cleanupError } = await supabase.auth.admin.deleteUser(createdAuth.user.id);
        if (cleanupError) {
          throw new Error(`Could not save the user profile (${error.message}); auth-account cleanup also failed (${cleanupError.message}).`);
        }
        if (error.code === '23505') {
          return res.status(409).json({ error: 'That username is already in use.' });
        }
        throw error;
      }
      return res.status(201).json(data);
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('users error:', err);
    return res.status(500).json({ error: err.message });
  }
}
