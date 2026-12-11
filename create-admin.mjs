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

const supabase = createClient(url, serviceRoleKey);
const { count, error: countError } = await supabase
  .from('app_users')
  .select('user_id', { count: 'exact', head: true });
if (countError) throw countError;
if (count > 0) throw new Error('An app user already exists. The initial administrator can only be created once.');

const { data: authData, error: authError } = await supabase.auth.admin.createUser({
  email: loginEmail(username),
  password,
  email_confirm: true,
  user_metadata: { username },
});
if (authError) throw authError;

const { error: profileError } = await supabase.from('app_users').insert({
  user_id: authData.user.id,
  username,
  role: 'admin',
  must_change_password: false,
});
if (profileError) {
  const { error: cleanupError } = await supabase.auth.admin.deleteUser(authData.user.id);
  if (cleanupError) {
    throw new Error(`Could not create the administrator profile (${profileError.message}); cleanup also failed (${cleanupError.message}).`);
  }
  throw profileError;
}

console.log(`Initial administrator "${username}" created.`);
