import { FormEvent, useCallback, useEffect, useState } from 'react';
import { KeyRound, UserPlus, UsersRound } from 'lucide-react';
import { api } from '../lib/api';
import { Button, Card, CardHeader, Field, TextInput } from '../components/ui';

type UserRow = {
  user_id: string;
  username: string;
  role: 'admin' | 'user';
  created_at: string;
  created_by: string | null;
};

export default function Users() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      setUsers(await api.get('/api/users'));
    } catch (err) {
      setError((err as Error).message || 'Could not load users.');
    }
  }, []);

  useEffect(() => {
    let active = true;
    api.get('/api/users')
      .then((items) => {
        if (active) setUsers(items);
      })
      .catch((err) => {
        if (active) setError((err as Error).message || 'Could not load users.');
      });
    return () => {
      active = false;
    };
  }, []);

  const createUser = async (event: FormEvent) => {
    event.preventDefault();
    setMessage('');
    setError('');
    setBusy(true);
    try {
      await api.post('/api/users', { username, password });
      setUsername('');
      setPassword('');
      setMessage('User created. Share the temporary password with them securely; they must change it at first sign-in.');
      await load();
    } catch (err) {
      setError((err as Error).message || 'Could not create user.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader
          title="Add app user"
          subtitle="New accounts sign in with a username and temporary password."
          icon={<UserPlus size={15} />}
        />
        <form onSubmit={createUser} className="grid gap-4 sm:grid-cols-2">
          <Field label="Username" hint="3-30 characters; letters, numbers, dot, underscore, or hyphen">
            <TextInput value={username} onChange={setUsername} autoComplete="off" />
          </Field>
          <Field label="Temporary password" hint="At least 8 characters; the user must change it after signing in">
            <TextInput
              type="password"
              value={password}
              onChange={setPassword}
              autoComplete="new-password"
            />
          </Field>
          {error ? <p role="alert" className="text-sm text-ember-400 sm:col-span-2">{error}</p> : null}
          {message ? <p role="status" className="text-sm text-jade-400 sm:col-span-2">{message}</p> : null}
          <div className="sm:col-span-2">
            <Button type="submit" disabled={busy || !username || password.length < 8}>
              <KeyRound size={14} /> {busy ? 'Creating…' : 'Create user'}
            </Button>
          </div>
        </form>
      </Card>

      <Card>
        <CardHeader
          title="App users"
          subtitle="Regular users can view, add, and edit business records; only admins can delete or manage users."
          icon={<UsersRound size={15} />}
        />
        {error && !users.length ? <p role="alert" className="text-sm text-ember-400">{error}</p> : null}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-y border-coal-800 text-[10px] uppercase tracking-[0.1em] text-bone-600">
                <th className="py-2.5 pr-4 font-medium">Username</th>
                <th className="py-2.5 pr-4 font-medium">Access</th>
                <th className="py-2.5 pr-4 font-medium">Added by</th>
                <th className="py-2.5 font-medium">Created</th>
              </tr>
            </thead>
            <tbody>
              {users.map((item) => (
                <tr key={item.user_id} className="border-b border-coal-850/70">
                  <td className="py-3 pr-4 font-medium text-bone-200">{item.username}</td>
                  <td className="py-3 pr-4 text-bone-400">{item.role === 'admin' ? 'Administrator' : 'User'}</td>
                  <td className="py-3 pr-4 text-bone-400">{item.created_by || 'Initial setup'}</td>
                  <td className="py-3 text-bone-500">{new Date(item.created_at).toLocaleString()}</td>
                </tr>
              ))}
              {!users.length && !error ? (
                <tr><td colSpan={4} className="py-5 text-center text-bone-500">No users found.</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
