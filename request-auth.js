import supabase, { createActorClient } from '../../api/db-client.js';

export async function authorizeRequest(req, res, requiredRole, allowPasswordChange = false) {
  const authorization = req.headers?.authorization || req.headers?.Authorization || '';
  const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) {
    res.status(401).json({ error: 'Sign in is required' });
    return null;
  }

  const { data: authData, error: authError } = await supabase.auth.getUser(token);
  if (authError || !authData.user) {
    res.status(401).json({ error: 'Your session is invalid or has expired. Sign in again.' });
    return null;
  }

  const { data: profile, error: profileError } = await supabase
    .from('app_users')
    .select('user_id, username, role, must_change_password')
    .eq('user_id', authData.user.id)
    .maybeSingle();
  if (profileError) throw profileError;
  if (!profile) {
    res.status(403).json({ error: 'This account does not have app access' });
    return null;
  }
  if (profile.must_change_password && !allowPasswordChange) {
    res.status(403).json({ error: 'Change your temporary password before using the app.' });
    return null;
  }
  if (requiredRole && profile.role !== requiredRole) {
    res.status(403).json({ error: 'Administrator access is required' });
    return null;
  }

  return {
    user: profile,
    supabase: createActorClient(profile.user_id, profile.username),
  };
}
