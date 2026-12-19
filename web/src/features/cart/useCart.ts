import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { cartApi } from '@/features/cart/cartApi';
import {
  addGuestCartItem,
  clearGuestCart,
  removeGuestCartItem,
  updateGuestCartQuantity,
} from '@/features/cart/guestCartSlice';
import { pushToast, setCartDrawerOpen } from '@/features/ui/uiSlice';
import { getErrorMessage } from '@/lib/format';
import type { CartResponse, ProductSummaryResponse } from '@/types/api';

export function useCart() {
  const dispatch = useAppDispatch();
  const qc = useQueryClient();
  const isAuthenticated = useAppSelector((s) => s.auth.isAuthenticated);
  const guestItems = useAppSelector((s) => s.guestCart.items);

  // Track per-product in-flight mutations (add/remove) & debounced quantity timers
  const [pendingProductIds, setPendingProductIds] = useState<string[]>([]);
  const qtyTimersRef = useRef<Record<string, number>>({});

  useEffect(() => {
    const timers = qtyTimersRef.current;
    return () => {
      Object.values(timers).forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const markPending = (productId: string) => {
    setPendingProductIds((prev) =>
      prev.includes(productId) ? prev : [...prev, productId],
    );
  };

  const unmarkPending = (productId: string) => {
    setPendingProductIds((prev) => prev.filter((id) => id !== productId));
  };

  const isProductPending = (productId: string) =>
    pendingProductIds.includes(productId);

  const cartQuery = useQuery({
    queryKey: ['cart'],
    queryFn: cartApi.getCart,
    enabled: isAuthenticated,
  });

  const guestCart: CartResponse = {
    items: guestItems.map((g) => ({
      id: g.productId,
      productId: g.productId,
      sku: g.sku,
      title: g.title,
      slug: g.slug,
      thumbnailUrl: g.thumbnailUrl,
      unitPrice: g.unitPrice,
      discountedPrice: g.discountedPrice,
      quantity: g.quantity,
      lineTotal: g.discountedPrice * g.quantity,
      availableStock: g.availableStock,
      inStock: g.availableStock > 0,
    })),
    totalItems: guestItems.reduce((sum, i) => sum + i.quantity, 0),
    subtotal: guestItems.reduce(
      (sum, i) => sum + i.discountedPrice * i.quantity,
      0,
    ),
    hasStockIssues: guestItems.some(
      (i) => i.quantity > i.availableStock || i.availableStock <= 0,
    ),
  };

  const addMutation = useMutation({
    mutationFn: ({
      productId,
      quantity,
    }: {
      productId: string;
      quantity: number;
    }) => cartApi.addItem(productId, quantity),
    onMutate: ({ productId }) => {
      markPending(productId);
    },
    onSuccess: (updated) => {
      qc.setQueryData(['cart'], updated);
      dispatch(setCartDrawerOpen(true));
      dispatch(pushToast({ title: 'Added to bag', type: 'success' }));
    },
    onError: (err) => {
      dispatch(
        pushToast({
          title: 'Could not add item',
          description: getErrorMessage(err),
          type: 'error',
        }),
      );
    },
    onSettled: (_data, _err, vars) => {
      unmarkPending(vars.productId);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({
      productId,
      quantity,
    }: {
      productId: string;
      quantity: number;
    }) => cartApi.updateItem(productId, quantity),
    onSuccess: (updated) => {
      qc.setQueryData(['cart'], updated);
    },
    onError: (err) => {
      qc.invalidateQueries({ queryKey: ['cart'] });
      dispatch(
        pushToast({
          title: 'Quantity update failed',
          description: getErrorMessage(err),
          type: 'error',
        }),
      );
    },
  });

  const removeMutation = useMutation({
    mutationFn: (productId: string) => cartApi.removeItem(productId),
    onMutate: (productId) => {
      if (qtyTimersRef.current[productId]) {
        window.clearTimeout(qtyTimersRef.current[productId]);
        delete qtyTimersRef.current[productId];
      }
      markPending(productId);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cart'] });
    },
    onError: (err) => {
      dispatch(
        pushToast({
          title: 'Could not remove item',
          description: getErrorMessage(err),
          type: 'error',
        }),
      );
    },
    onSettled: (_data, _err, productId) => {
      unmarkPending(productId);
    },
  });

  const clearMutation = useMutation({
    mutationFn: cartApi.clearCart,
    onSuccess: () => {
      Object.values(qtyTimersRef.current).forEach((id) =>
        window.clearTimeout(id),
      );
      qtyTimersRef.current = {};
      qc.setQueryData<CartResponse>(['cart'], {
        items: [],
        totalItems: 0,
        subtotal: 0,
        hasStockIssues: false,
      });
    },
  });

  const addItem = (
    product: Pick<
      ProductSummaryResponse,
      | 'id'
      | 'title'
      | 'slug'
      | 'sku'
      | 'thumbnailUrl'
      | 'price'
      | 'discountedPrice'
      | 'stockQuantity'
    >,
    quantity = 1,
  ) => {
    if (isAuthenticated) {
      if (isProductPending(product.id)) return;
      addMutation.mutate({ productId: product.id, quantity });
    } else {
      dispatch(
        addGuestCartItem({
          productId: product.id,
          title: product.title,
          slug: product.slug,
          sku: product.sku,
          thumbnailUrl: product.thumbnailUrl,
          unitPrice: product.price,
          discountedPrice: product.discountedPrice,
          availableStock: product.stockQuantity,
          quantity,
        }),
      );
      dispatch(setCartDrawerOpen(true));
      dispatch(pushToast({ title: 'Added to bag', type: 'success' }));
    }
  };

  const updateQuantity = (productId: string, quantity: number) => {
    if (quantity < 1) return;
    if (isAuthenticated) {
      // Optimistically update UI immediately, debounce server PUT (350ms)
      const current = qc.getQueryData<CartResponse>(['cart']);
      if (current) {
        const nextItems = current.items.map((item) =>
          item.productId === productId
            ? {
                ...item,
                quantity,
                lineTotal: item.discountedPrice * quantity,
              }
            : item,
        );
        qc.setQueryData<CartResponse>(['cart'], {
          ...current,
          items: nextItems,
          totalItems: nextItems.reduce((s, i) => s + i.quantity, 0),
          subtotal: nextItems.reduce((s, i) => s + i.lineTotal, 0),
        });
      }

      if (qtyTimersRef.current[productId]) {
        window.clearTimeout(qtyTimersRef.current[productId]);
      }
      qtyTimersRef.current[productId] = window.setTimeout(() => {
        delete qtyTimersRef.current[productId];
        updateMutation.mutate({ productId, quantity });
      }, 350);
    } else {
      dispatch(updateGuestCartQuantity({ productId, quantity }));
    }
  };

  const removeItem = (productId: string) => {
    if (isAuthenticated) {
      if (isProductPending(productId)) return;
      removeMutation.mutate(productId);
    } else {
      dispatch(removeGuestCartItem(productId));
    }
  };

  const clear = () => {
    if (isAuthenticated) {
      if (clearMutation.isPending) return;
      clearMutation.mutate();
    } else {
      dispatch(clearGuestCart());
    }
  };

  return {
    cart: isAuthenticated
      ? (cartQuery.data ?? {
          items: [],
          totalItems: 0,
          subtotal: 0,
          hasStockIssues: false,
        })
      : guestCart,
    isLoading: isAuthenticated && cartQuery.isLoading,
    isMutating:
      addMutation.isPending ||
      updateMutation.isPending ||
      removeMutation.isPending ||
      clearMutation.isPending,
    isProductPending,
    addItem,
    updateQuantity,
    removeItem,
    clear,
  };
}
