import type { ReactNode } from 'react';
import type { OrderStatus, StockStatus } from '@/types/api';

type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'error';

const toneClasses: Record<Tone, string> = {
  neutral:
    'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)]',
  accent:
    'bg-[var(--accent-soft)] text-[var(--accent-primary)] border-transparent',
  success:
    'bg-[var(--status-success-soft)] text-[var(--status-success)] border-transparent',
  warning:
    'bg-[var(--status-warning-soft)] text-[var(--status-warning)] border-transparent',
  error:
    'bg-[var(--status-error-soft)] text-[var(--status-error)] border-transparent',
};

export function Badge({
  tone = 'neutral',
  className = '',
  children,
}: {
  tone?: Tone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-[2px] border px-2 py-0.5 font-mono-code text-[11px] font-medium tracking-wide ${toneClasses[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function StockBadge({
  status,
  quantity,
}: {
  status: StockStatus;
  quantity?: number;
}) {
  if (status === 'OUT_OF_STOCK') {
    return <Badge tone="error">OUT_OF_STOCK</Badge>;
  }
  if (status === 'LOW_STOCK') {
    return (
      <Badge tone="warning">
        LOW_STOCK{quantity !== undefined ? ` · ${quantity} left` : ''}
      </Badge>
    );
  }
  return (
    <Badge tone="success">
      IN_STOCK{quantity !== undefined ? ` (${quantity})` : ''}
    </Badge>
  );
}

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const toneMap: Record<OrderStatus, Tone> = {
    PENDING_PAYMENT: 'warning',
    CONFIRMED: 'accent',
    PROCESSING: 'accent',
    SHIPPED: 'neutral',
    DELIVERED: 'success',
    CANCELLED: 'error',
  };
  return <Badge tone={toneMap[status]}>{status}</Badge>;
}
