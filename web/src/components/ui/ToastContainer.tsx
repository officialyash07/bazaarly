import { useEffect } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { dismissToast, type ToastType } from '@/features/ui/uiSlice';

const icons: Record<ToastType, typeof CheckCircle2> = {
  success: CheckCircle2,
  error: AlertCircle,
  warning: AlertCircle,
  info: Info,
};

const borderAccents: Record<ToastType, string> = {
  success: 'border-l-[var(--status-success)]',
  error: 'border-l-[var(--status-error)]',
  warning: 'border-l-[var(--status-warning)]',
  info: 'border-l-[var(--accent-primary)]',
};

export function ToastContainer() {
  const toasts = useAppSelector((s) => s.ui.toasts);
  const dispatch = useAppDispatch();

  useEffect(() => {
    if (toasts.length === 0) return;
    const timers = toasts.map((t) =>
      window.setTimeout(() => dispatch(dismissToast(t.id)), 4000),
    );
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [toasts, dispatch]);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2"
    >
      {toasts.map((toast) => {
        const Icon = icons[toast.type];
        return (
          <div
            key={toast.id}
            role="status"
            className={`flex items-start gap-3 rounded-[2px] border border-[var(--border-subtle)] border-l-4 bg-[var(--bg-surface)] p-3.5 shadow-lg ${borderAccents[toast.type]}`}
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-primary)]" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                {toast.title}
              </p>
              {toast.description && (
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dispatch(dismissToast(toast.id))}
              aria-label="Dismiss notification"
              className="rounded p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
