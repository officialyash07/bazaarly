import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAppDispatch } from '@/app/hooks';
import { Badge, OrderStatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { accountApi } from '@/features/account/accountApi';
import { pushToast } from '@/features/ui/uiSlice';
import { formatDate, formatINR, getErrorMessage } from '@/lib/format';

export default function OrderDetailPage() {
  const { orderNumber = '' } = useParams();
  const qc = useQueryClient();
  const dispatch = useAppDispatch();
  const [reason, setReason] = useState('');

  const { data: order, isLoading } = useQuery({
    queryKey: ['order', orderNumber],
    queryFn: () => accountApi.getOrderDetail(orderNumber),
    enabled: Boolean(orderNumber),
  });

  const cancelMutation = useMutation({
    mutationFn: () => accountApi.cancelOrder(orderNumber, reason.trim() || undefined),
    onSuccess: (updated) => {
      qc.setQueryData(['order', orderNumber], updated);
      qc.invalidateQueries({ queryKey: ['orders'] });
      dispatch(pushToast({ title: 'Order cancelled', type: 'info' }));
    },
    onError: (err) => {
      dispatch(
        pushToast({
          title: 'Cannot cancel order',
          description: getErrorMessage(err),
          type: 'error',
        }),
      );
    },
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-12">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <h1 className="font-serif-display text-3xl">Order Not Found</h1>
        <Link to="/account/orders" className="mt-4 inline-block">
          <Button variant="secondary">Back to Orders</Button>
        </Link>
      </div>
    );
  }

  const canCancel =
    order.orderStatus === 'PENDING_PAYMENT' ||
    order.orderStatus === 'CONFIRMED' ||
    order.orderStatus === 'PROCESSING';

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <Link
        to="/account/orders"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Orders
      </Link>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div>
          <p className="font-mono-code text-xs text-[var(--text-muted)]">
            Placed on {formatDate(order.createdAt)}
          </p>
          <h1 className="mt-1 font-serif-display text-3xl text-[var(--text-primary)]">
            Order {order.orderNumber}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <OrderStatusBadge status={order.orderStatus} />
          <Badge>{order.paymentStatus}</Badge>
        </div>
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <div className="rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <p className="font-mono-code text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
            Shipping Snapshot
          </p>
          <p className="mt-2 text-sm font-semibold">
            {order.shippingAddressSnapshot.recipientName}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {order.shippingAddressSnapshot.addressLine1}
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            {order.shippingAddressSnapshot.city},{' '}
            {order.shippingAddressSnapshot.state}{' '}
            {order.shippingAddressSnapshot.pincode}
          </p>
          <p className="mt-1 font-mono-code text-[11px] text-[var(--text-muted)]">
            {order.shippingAddressSnapshot.phoneNumber}
          </p>
        </div>

        <div className="rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-sm">
          <p className="font-mono-code text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
            Payment & Totals
          </p>
          <div className="mt-3 space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Subtotal</span>
              <span>{formatINR(order.subtotalAmount)}</span>
            </div>
            {order.discountAmount > 0 && (
              <div className="flex justify-between text-[var(--status-success)]">
                <span>Discount ({order.couponCodeSnapshot})</span>
                <span>−{formatINR(order.discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Shipping</span>
              <span>{formatINR(order.shippingFee)}</span>
            </div>
            <div className="flex justify-between border-t border-[var(--border-subtle)] pt-2 text-sm font-bold">
              <span>Total</span>
              <span>{formatINR(order.totalAmount)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Items */}
      <div className="mt-6 space-y-3 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <p className="font-mono-code text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
          Line Items
        </p>
        {order.items.map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-3"
          >
            <div className="flex items-center gap-3">
              <div className="h-14 w-12 overflow-hidden rounded-[2px] bg-[var(--bg-elevated)]">
                {item.productImageSnapshot && (
                  <img
                    src={item.productImageSnapshot}
                    alt={item.productTitleSnapshot}
                    className="h-full w-full object-cover"
                  />
                )}
              </div>
              <div>
                <p className="text-sm font-semibold">
                  {item.productTitleSnapshot}
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  {item.quantity} × {formatINR(item.unitPriceAtPurchase)}
                </p>
              </div>
            </div>
            <span className="text-sm font-bold">
              {formatINR(item.lineTotal)}
            </span>
          </div>
        ))}
      </div>

      {/* Cancel Order */}
      {canCancel && (
        <div className="mt-6 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <p className="text-xs font-semibold text-[var(--text-primary)]">
            Need to cancel this order?
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Optional cancellation reason"
              className="flex-1 rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
            />
            <Button
              variant="danger"
              size="sm"
              isLoading={cancelMutation.isPending}
              onClick={() => cancelMutation.mutate()}
            >
              Cancel Order
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
