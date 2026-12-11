import { createClient } from '@supabase/supabase-js';
import { triggerRestore } from './db-wake.js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const serverFetch = async (url, options) => {
  const res = await fetch(url, options);
  if (!res.ok && res.status >= 500) triggerRestore();
  return res;
};

const supabase = createClient(
  url,
  serviceRoleKey,
  { global: { fetch: serverFetch } },
);

export function createActorClient(userId, username) {
  return createClient(url, serviceRoleKey, {
    global: {
      fetch: serverFetch,
      headers: {
        'x-actor-user-id': userId,
        'x-actor-username': username,
      },
    },
  });
}

export default supabase;
