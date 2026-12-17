import type { ProblemDetail } from '@/types/api';

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
});

export function formatINR(amount: number | undefined | null): string {
  if (amount === undefined || amount === null || Number.isNaN(amount)) {
    return '₹0.00';
  }
  return inrFormatter.format(amount);
}

export function formatDate(iso: string | undefined | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function isApiProblem(err: unknown): err is ProblemDetail {
  return (
    typeof err === 'object' &&
    err !== null &&
    'status' in err &&
    'detail' in err &&
    typeof (err as ProblemDetail).detail === 'string'
  );
}

export function getErrorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (isApiProblem(err)) {
    if (err.status === 429 && err.retryAfterSeconds) {
      return `Too many requests. Please wait ${err.retryAfterSeconds}s before retrying.`;
    }
    return err.detail;
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

export function sanitizeDigitsOnly(value: string, maxLength = 12): string {
  return value.replace(/\D/g, '').slice(0, maxLength);
}

export function sanitizePhoneInput(value: string, maxLength = 16): string {
  const hasLeadingPlus = value.startsWith('+');
  const digits = value.replace(/\D/g, '');
  return (hasLeadingPlus ? '+' + digits : digits).slice(0, maxLength);
}
