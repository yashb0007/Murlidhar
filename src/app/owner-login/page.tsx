'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { useMurlidhar } from '@/frontend/state/murlidhar-store';
import { StateButton } from '@/frontend/components/ui/StateButton';
import { SHOP_INFO } from '@/shared/menu-data';

export default function OwnerLoginPage() {
  const router = useRouter();
  const { loginWithPassword } = useMurlidhar();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    const result = await loginWithPassword(username, password);
    setSubmitting(false);
    if (result.ok) {
      router.replace('/owner');
      return;
    }
    setError(result.error ?? 'Owner sign-in failed.');
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-surface-2 px-phone-gutter py-xl">
      <form
        onSubmit={handleSubmit}
        className="card flex w-full max-w-sm flex-col gap-md p-lg"
      >
        <Link href="/" className="-my-sm inline-flex min-h-tap items-center gap-xs self-start font-label text-label text-muted hover:text-ink">
          <ArrowLeft className="w-4 h-4" />
          Customer menu
        </Link>
        <div>
          <h1 className="font-h1 text-h1 text-ink">Owner sign in</h1>
          <p className="font-body text-body-sm text-muted">{SHOP_INFO.name}</p>
        </div>
        {process.env.NODE_ENV === 'development' && (
          <p className="font-body text-body-sm text-muted">
            For local PIN testing, <Link href="/counter/login" className="link">choose Owner and enter 9999</Link>.
          </p>
        )}
        <label className="flex flex-col gap-xs font-label text-label text-ink">
          Username
          <input
            autoComplete="username"
            required
            minLength={3}
            maxLength={32}
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            className="field"
          />
        </label>
        <label className="flex flex-col gap-xs font-label text-label text-ink">
          Password
          <input
            autoComplete="current-password"
            type="password"
            required
            minLength={12}
            maxLength={128}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="field"
          />
        </label>
        {error && <p className="text-danger font-body text-body-sm" role="alert">{error}</p>}
        <StateButton type="submit" state={submitting ? 'busy' : 'idle'} busyLabel="Signing in…" className="btn-lg btn-primary w-full">
          Sign in
        </StateButton>
      </form>
    </main>
  );
}
