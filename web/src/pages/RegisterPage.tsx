import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { PhoneInput } from '@/components/ui/PhoneInput';
import { authApi, GOOGLE_OAUTH2_URL } from '@/features/auth/authApi';
import { useCompleteAuth } from '@/features/auth/useAuthSync';
import { isApiProblem } from '@/lib/format';
import type { ProblemDetail } from '@/types/api';

const registerSchema = z.object({
  fullName: z
    .string()
    .min(2, 'Full name must be at least 2 characters')
    .max(120, 'Full name must be under 120 characters'),
  email: z.string().email('Please provide a valid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(72, 'Password must be under 72 characters')
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/,
      'Must include 1 uppercase, 1 lowercase, and 1 digit',
    ),
  phoneNumber: z
    .string()
    .regex(/^$|^[0-9+\-\s]{7,20}$/, 'Invalid phone number format')
    .optional(),
});

type RegisterForm = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const navigate = useNavigate();
  const completeAuth = useCompleteAuth();
  const [apiError, setApiError] = useState<ProblemDetail | null>(null);

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { phoneNumber: '' },
  });

  const registerMutation = useMutation({
    mutationFn: authApi.register,
    onSuccess: async (auth) => {
      setApiError(null);
      await completeAuth(auth);
      navigate('/', { replace: true });
    },
    onError: (err) => {
      if (isApiProblem(err)) {
        setApiError(err);
      } else {
        setApiError({
          status: 500,
          detail: 'Registration failed. Please try again.',
        });
      }
    },
  });

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8">
        <p className="font-mono-code text-[11px] uppercase tracking-widest text-[var(--accent-primary)]">
          Create Account
        </p>
        <h1 className="mt-1 font-serif-display text-3xl text-[var(--text-primary)]">
          Join Bazaarly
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
            {apiError.errors && (
              <ul className="mt-2 list-disc pl-4">
                {Object.entries(apiError.errors).map(([field, msg]) => (
                  <li key={field}>
                    <span className="font-semibold">{field}:</span> {msg}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <form
          onSubmit={handleSubmit((data) =>
            registerMutation.mutate({
              ...data,
              phoneNumber: data.phoneNumber?.trim() || undefined,
            }),
          )}
          className="mt-6 space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold text-[var(--text-primary)]">
              Full Name
            </label>
            <input
              type="text"
              autoComplete="name"
              {...register('fullName')}
              className="mt-1 w-full rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2.5 text-sm text-[var(--text-primary)]"
            />
            {errors.fullName && (
              <p className="mt-1 text-xs text-[var(--status-error)]">
                {errors.fullName.message}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--text-primary)]">
              Email Address
            </label>
            <input
              type="email"
              autoComplete="email"
              {...register('email')}
              className="mt-1 w-full rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2.5 text-sm text-[var(--text-primary)]"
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
              autoComplete="new-password"
              className="mt-1"
              {...register('password')}
            />
            {errors.password && (
              <p className="mt-1 text-xs text-[var(--status-error)]">
                {errors.password.message}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--text-primary)]">
              Phone Number (optional)
            </label>
            <Controller
              name="phoneNumber"
              control={control}
              render={({ field }) => (
                <PhoneInput
                  value={field.value ?? ''}
                  onChange={field.onChange}
                  placeholder="9876543210"
                  className="mt-1"
                />
              )}
            />
            {errors.phoneNumber && (
              <p className="mt-1 text-xs text-[var(--status-error)]">
                {errors.phoneNumber.message}
              </p>
            )}
          </div>

          <Button
            type="submit"
            variant="accent"
            size="lg"
            isLoading={registerMutation.isPending}
            className="w-full"
          >
            Create Account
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
          <span className="font-bold">G</span> Sign up with Google
        </a>

        <p className="mt-6 text-center text-xs text-[var(--text-secondary)]">
          Already have an account?{' '}
          <Link
            to="/login"
            className="font-semibold text-[var(--accent-primary)] hover:underline"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
