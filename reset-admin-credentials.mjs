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

const oldUsername = normalizeUsername(process.env.OLD_ADMIN_USERNAME);
const username = normalizeUsername(process.env.INITIAL_ADMIN_USERNAME || envFile.INITIAL_ADMIN_USERNAME);
const password = process.env.INITIAL_ADMIN_PASSWORD || envFile.INITIAL_ADMIN_PASSWORD;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL || envFile.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || envFile.SUPABASE_SERVICE_ROLE_KEY;

if (!oldUsername) throw new Error('Set OLD_ADMIN_USERNAME to the existing administrator username.');
if (!validUsername(username)) throw new Error('INITIAL_ADMIN_USERNAME must be 3-30 characters: letters, numbers, dot, underscore, or hyphen.');
if (!password || password.length < 8) throw new Error('Set INITIAL_ADMIN_PASSWORD to a password with at least 8 characters.');
if (!url || !serviceRoleKey) throw new Error('Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY first.');

const supabase = createClient(url, serviceRoleKey, { auth: { persistSession: false } });
const { data: profile, error: profileError } = await supabase
  .from('app_users')
  .select('user_id, username, role')
  .eq('username', oldUsername)
  .maybeSingle();
if (profileError) throw profileError;
if (!profile || profile.role !== 'admin') throw new Error(`No administrator account was found for "${oldUsername}".`);

if (username !== oldUsername) {
  const { data: existingProfile, error: existingError } = await supabase
    .from('app_users')
    .select('user_id')
    .eq('username', username)
    .maybeSingle();
  if (existingError) throw existingError;
  if (existingProfile) throw new Error(`Username "${username}" is already in use.`);
}

const { error: authError } = await supabase.auth.admin.updateUserById(profile.user_id, {
  email: loginEmail(username),
  password,
  user_metadata: { username },
});
if (authError) throw authError;

if (username !== oldUsername) {
  const { error: renameError } = await supabase
    .from('app_users')
    .update({ username })
    .eq('user_id', profile.user_id);
  if (renameError) {
    throw new Error(`Auth account was updated, but the profile could not be renamed: ${renameError.message}`);
  }
}

console.log(`Administrator credentials updated for "${username}".`);
