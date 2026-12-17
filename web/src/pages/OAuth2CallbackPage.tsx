import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { authApi } from '@/features/auth/authApi';
import { useCompleteAuth } from '@/features/auth/useAuthSync';

export default function OAuth2CallbackPage() {
  const navigate = useNavigate();
  const completeAuth = useCompleteAuth();

  const [token] = useState<string | null>(() => {
    const hash = window.location.hash.replace(/^#/, '');
    return new URLSearchParams(hash).get('accessToken');
  });

  const [error, setError] = useState<string | null>(() => {
    const queryErr = new URLSearchParams(window.location.search).get('error');
    if (queryErr) {
      return `Google authentication failed: ${queryErr}`;
    }
    const hash = window.location.hash.replace(/^#/, '');
    if (!new URLSearchParams(hash).get('accessToken')) {
      return 'Google sign-in did not return an access token.';
    }
    return null;
  });

  useEffect(() => {
    if (!token) return;

    let cancelled = false;
    (async () => {
      try {
        const user = await authApi.me(token);
        if (cancelled) return;
        await completeAuth({
          accessToken: token,
          tokenType: 'Bearer',
          expiresInSeconds: 900,
          user,
        });
        navigate('/', { replace: true });
      } catch {
        if (!cancelled) {
          setError('Could not complete Google authentication.');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [token, completeAuth, navigate]);

  if (error) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <h1 className="font-serif-display text-3xl text-[var(--text-primary)]">
          Sign-in Interrupted
        </h1>
        <p className="mt-2 text-sm text-[var(--status-error)]">{error}</p>
        <Link to="/login" className="mt-6 inline-block">
          <Button>Return to Sign In</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <p className="font-mono-code text-xs uppercase tracking-widest text-[var(--accent-primary)]">
        Completing Google Sign-In
      </p>
      <p className="mt-2 text-sm text-[var(--text-secondary)]">
        Syncing your session and shopping bag...
      </p>
    </div>
  );
}
