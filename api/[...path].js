import activity from '../lib/server/routes/activity.js';
import authMe from '../lib/server/routes/auth-me.js';
import authPassword from '../lib/server/routes/auth-password.js';
import users from '../lib/server/routes/users.js';

const routes = {
  activity,
  'auth-me': authMe,
  'auth-password': authPassword,
  users,
};

export default async function handler(req, res) {
  const pathname = new URL(req.url || '/', 'http://localhost').pathname;
  const routeName = pathname.split('/').filter(Boolean).pop();
  const route = routes[routeName];
  if (!route) return res.status(404).json({ error: 'Not found' });
  return route(req, res);
}
