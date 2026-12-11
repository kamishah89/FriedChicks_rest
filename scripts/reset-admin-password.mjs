import { createClient } from '@supabase/supabase-js';
import fs from 'node:fs';
import { loginEmail, normalizeUsername, validUsername } from '../lib/auth.js';

const envFile = fs.existsSync('.env')
  ? Object.fromEntries(
      fs.readFileSync('.env', 'utf8').split(/\r?\n/).filter(Boolean).map((line) => {
        const index = line.indexOf('=');
        return index < 0
          ? [line.trim(), '']
          : [line.slice(0, index).trim(), line.slice(index + 1).trim().replace(/^"|"$/g, '')];
      }),
    )
  : {};
const username = normalizeUsername(
  process.env.INITIAL_ADMIN_USERNAME || envFile.INITIAL_ADMIN_USERNAME,
);
const password = process.env.INITIAL_ADMIN_PASSWORD || envFile.INITIAL_ADMIN_PASSWORD;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL || envFile.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || envFile.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceRoleKey) {
  throw new Error('Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY first.');
}
if (!validUsername(username)) {
  throw new Error('INITIAL_ADMIN_USERNAME must be 3-30 characters: letters, numbers, dot, underscore, or hyphen.');
}
if (!password || password.length < 8) {
  throw new Error('Set INITIAL_ADMIN_PASSWORD to a password with at least 8 characters.');
}

const supabase = createClient(url, serviceRoleKey, { auth: { persistSession: false } });
const { data: profile, error: profileError } = await supabase
  .from('app_users')
  .select('user_id, username, role')
  .eq('username', username)
  .maybeSingle();
if (profileError) throw profileError;
if (!profile || profile.role !== 'admin') {
  throw new Error(`No administrator account was found for "${username}".`);
}

const { data: authData, error: authError } = await supabase.auth.admin.listUsers({
  page: 1,
  perPage: 1000,
});
if (authError) throw authError;
const authUser = authData.users.find(
  (user) =>
    user.id === profile.user_id &&
    user.email === loginEmail(username),
);
if (!authUser) {
  throw new Error(`The administrator profile "${username}" has no matching sign-in account.`);
}

const { error: updateError } = await supabase.auth.admin.updateUserById(profile.user_id, {
  password,
});
if (updateError) throw updateError;

console.log(`Password updated for administrator "${username}".`);
