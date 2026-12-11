export function normalizeUsername(username) {
  return String(username || '').trim().toLowerCase();
}

export function loginEmail(username) {
  return `${normalizeUsername(username)}@login.friedchicks.invalid`;
}

export function validUsername(username) {
  return /^[a-z0-9][a-z0-9._-]{2,29}$/.test(normalizeUsername(username));
}
