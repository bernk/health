import { useState } from 'react';
import { login } from '../lib/data.ts';

export function Login({ onSignedIn }: { onSignedIn: () => void }) {
  const [password, setPassword] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await login(password);
      onSignedIn();
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  };

  return (
    <div className="login">
      <form className="card login-card" onSubmit={submit}>
        <img src="/icons/icon-192.png" alt="" className="login-icon" />
        <h1>Labs</h1>
        <p className="muted">Enter your password to see your results.</p>
        {/* Hidden username helps iOS Keychain save and fill the password. */}
        <input type="text" name="username" autoComplete="username" value="labs" readOnly hidden />
        <input type="password" name="password" autoComplete="current-password" placeholder="Password" value={password}
          onChange={(e) => setPassword(e.target.value)} required autoFocus />
        {err && <p className="text-bad small">{err}</p>}
        <button className="btn btn-primary wide" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </div>
  );
}
