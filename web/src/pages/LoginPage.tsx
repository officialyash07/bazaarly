import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { authApi, GOOGLE_OAUTH2_URL } from '@/features/auth/authApi';
import { useCompleteAuth } from '@/features/auth/useAuthSync';
import { isApiProblem } from '@/lib/format';
import type { ProblemDetail } from '@/types/api';

const loginSchema = z.object({
  email: z.string().email('Please provide a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const completeAuth = useCompleteAuth();
  const [apiError, setApiError] = useState<ProblemDetail | null>(null);

  const from =
    (location.state as { from?: string } | null)?.from || '/';

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  const loginMutation = useMutation({
    mutationFn: authApi.login,
    onSuccess: async (auth) => {
      setApiError(null);
      await completeAuth(auth);
      navigate(from, { replace: true });
    },
    onError: (err) => {
      if (isApiProblem(err)) {
        setApiError(err);
      } else {
        setApiError({
          status: 500,
          detail: 'Unable to sign in. Please try again.',
        });
      }
    },
  });

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8">
        <p className="font-mono-code text-[11px] uppercase tracking-widest text-[var(--accent-primary)]">
          Sign In
        </p>
        <h1 className="mt-1 font-serif-display text-3xl text-[var(--text-primary)]">
          Welcome back to Bazaarly
        </h1>

        {apiError && (
          <div
            role="alert"
            className="mt-5 rounded-[2px] border border-[var(--status-error)]/40 bg-[var(--status-error-soft)] p-3.5 text-xs text-[var(--status-error)]"
          >
            <p className="font-mono-code text-[11px] font-semibold">
              {apiError.status} {apiError.errorCode || 'ERROR'}
              {apiError.retryAfterSeconds
                ? ` · Retry-After: ${apiError.retryAfterSeconds}s`
                : ''}
            </p>
            <p className="mt-1">{apiError.detail}</p>
          </div>
        )}

        <form
          onSubmit={handleSubmit((data) => loginMutation.mutate(data))}
          className="mt-6 space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold text-[var(--text-primary)]">
              Email Address
            </label>
            <input
              type="email"
              autoComplete="email"
              {...register('email')}
              className="mt-1 w-full rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
            {errors.email && (
              <p className="mt-1 text-xs text-[var(--status-error)]">
                {errors.email.message}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--text-primary)]">
              Password
            </label>
            <PasswordInput
              autoComplete="current-password"
              {...register('password')}
            />
            {errors.password && (
              <p className="mt-1 text-xs text-[var(--status-error)]">
                {errors.password.message}
              </p>
            )}
          </div>

          <Button
            type="submit"
            size="lg"
            isLoading={loginMutation.isPending}
            className="w-full"
          >
            Sign In
          </Button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-[var(--border-subtle)]" />
          <span className="font-mono-code text-[10px] text-[var(--text-muted)]">
            OR
          </span>
          <div className="h-px flex-1 bg-[var(--border-subtle)]" />
        </div>

        <a
          href={GOOGLE_OAUTH2_URL}
          className="flex w-full items-center justify-center gap-2 rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)]"
        >
          <span className="font-bold">G</span> Continue with Google
        </a>

        <p className="mt-6 text-center text-xs text-[var(--text-secondary)]">
          New to Bazaarly?{' '}
          <Link
            to="/register"
            className="font-semibold text-[var(--accent-primary)] hover:underline"
          >
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
