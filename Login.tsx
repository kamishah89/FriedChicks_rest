import { FormEvent, useState } from 'react';
import { Drumstick, LogIn } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/useAuth';
import { Button, Card, Field, TextInput } from '../components/ui';
import { api } from '../lib/api';

export function Login() {
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(username, password);
    } catch (err) {
      setError((err as Error).message || 'Could not sign in.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="grain relative grid min-h-screen place-items-center px-4">
      <Card className="relative w-full max-w-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-fried-400 to-ember-500 text-coal-950">
            <Drumstick size={21} />
          </div>
          <div>
            <h1 className="font-display text-lg font-bold text-bone-50">Fried Chicks</h1>
            <p className="text-xs text-bone-500">Sign in to your account</p>
          </div>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <Field label="Username">
            <TextInput value={username} onChange={setUsername} autoComplete="username" />
          </Field>
          <Field label="Password">
            <TextInput
              type="password"
              value={password}
              onChange={setPassword}
              autoComplete="current-password"
            />
          </Field>
          {error ? <p role="alert" className="text-sm text-ember-400">{error}</p> : null}
          <Button type="submit" disabled={busy || !username || !password} className="w-full">
            <LogIn size={15} /> {busy ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>
      </Card>
    </main>
  );
}

export function ChangePassword({ forced = true }: { forced?: boolean }) {
  const { user, refreshUser, logout } = useAuth();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setSuccess('');
    if (password.length < 8) {
      setError('Use at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await api.post('/api/auth-password', { password });
      await refreshUser();
      if (!forced) {
        setPassword('');
        setConfirm('');
        setSuccess('Password updated.');
      }
    } catch (err) {
      setError((err as Error).message || 'Could not update the password.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="grain relative grid min-h-screen place-items-center px-4">
      <Card className="relative w-full max-w-sm">
        <h1 className="font-display text-lg font-semibold text-bone-50">
          {forced ? 'Set a new password' : 'Change your password'}
        </h1>
        <p className="mb-5 mt-1 text-sm text-bone-500">
          {forced
            ? `Welcome, ${user?.username}. Change your temporary password to continue.`
            : 'Choose a new password with at least 8 characters.'}
        </p>
        <form onSubmit={submit} className="space-y-4">
          <Field label="New password" hint="At least 8 characters">
            <TextInput
              type="password"
              value={password}
              onChange={setPassword}
              autoComplete="new-password"
            />
          </Field>
          <Field label="Confirm password">
            <TextInput
              type="password"
              value={confirm}
              onChange={setConfirm}
              autoComplete="new-password"
            />
          </Field>
          {error ? <p role="alert" className="text-sm text-ember-400">{error}</p> : null}
          {success ? <p role="status" className="text-sm text-jade-400">{success}</p> : null}
          <div className="flex items-center justify-between gap-3">
            <Button type="submit" disabled={busy || !password || !confirm}>
              {busy ? 'Saving…' : 'Save password'}
            </Button>
            {forced ? (
              <Button variant="ghost" onClick={() => void logout()}>Sign out</Button>
            ) : (
              <Link to="/" className="text-sm text-bone-500 hover:text-bone-200">Back to app</Link>
            )}
          </div>
        </form>
      </Card>
    </main>
  );
}
