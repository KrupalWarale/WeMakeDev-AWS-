import { useState } from 'react';
import { post } from '../api/client';
import type { UserDTO } from '../api/types';

export function AuthView({ onSuccess }: { onSuccess: (token: string) => void }) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return;
    const form = new FormData(event.currentTarget); setBusy(true); setError('');
    try {
      const result = await post<{ token: string; user: UserDTO }>(`/auth/${mode}`, {
        email: form.get('email'), password: form.get('password'), ...(mode === 'register' ? { name: form.get('name') } : {}),
      });
      onSuccess(result.token);
    } catch (error) { setError(error instanceof Error ? error.message : 'Unable to sign in.'); }
    finally { setBusy(false); }
  }
  return <main className="max-w-lg mx-auto px-5 py-14 pb-28">
    <p className="text-[#F5AD28] text-sm font-mono mb-3">Winter Ledger community</p>
    <h1 className="text-3xl font-bold mb-3">{mode === 'login' ? 'Welcome back' : 'Keep an animal warm'}</h1>
    <p className="text-white/60 mb-8">Sign in to report animals, offer shelter, and coordinate care with your neighbours.</p>
    <form onSubmit={submit} className="bg-[#161816] border border-white/10 rounded-xl p-6 space-y-5">
      {mode === 'register' && <label className="block text-sm">Name<input className="wl-input mt-2" name="name" autoComplete="name" required minLength={2} maxLength={80} /></label>}
      <label className="block text-sm">Email<input className="wl-input mt-2" name="email" type="email" autoComplete="email" required /></label>
      <label className="block text-sm">Password<input className="wl-input mt-2" name="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={mode === 'register' ? 12 : 1} maxLength={128} /></label>
      {mode === 'register' && <p className="text-xs text-white/50">Use at least 12 characters.</p>}
      {error && <p role="alert" className="text-sm text-[#E86B5A]">{error}</p>}
      <button className="wl-button w-full" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
      <button className="text-[#F5AD28] text-sm" type="button" disabled={busy} onClick={() => { setError(''); setMode(mode === 'login' ? 'register' : 'login'); }}>
        {mode === 'login' ? 'New here? Create an account' : 'Already registered? Sign in'}
      </button>
    </form>
  </main>;
}
