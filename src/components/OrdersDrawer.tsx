import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Package, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { OrderLineItem, OrderRecord } from '../types/store';
import { cancelCustomerOrder, fetchOrderItems } from '../services/storeService';
import { formatCents, formatOrderDate } from '../utils/format';

interface OrdersDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  orders: OrderRecord[];
  onSignIn: () => Promise<void>;
}

const STATUS_LABELS: Record<OrderRecord['status'], string> = {
  confirmed: 'Confirmed — Preparing',
  preparing: 'Warehouse Packing',
  shipped: 'In Transit',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

export const OrdersDrawer: React.FC<OrdersDrawerProps> = ({
  isOpen,
  onClose,
  user,
  orders,
  onSignIn,
}) => {
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [itemsByOrder, setItemsByOrder] = useState<Record<string, OrderLineItem[]>>({});
  const [loadingItemsId, setLoadingItemsId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  if (!isOpen) return null;

  const toggleExpand = async (orderId: string) => {
    if (expandedOrderId === orderId) {
      setExpandedOrderId(null);
      return;
    }
    setExpandedOrderId(orderId);
    if (!itemsByOrder[orderId]) {
      setLoadingItemsId(orderId);
      try {
        const items = await fetchOrderItems(orderId);
        setItemsByOrder((prev) => ({ ...prev, [orderId]: items }));
      } finally {
        setLoadingItemsId(null);
      }
    }
  };

  const handleCancel = async (orderId: string) => {
    setCancellingId(orderId);
    try {
      await cancelCustomerOrder(orderId);
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Your Orders"
    >
      <div className="bg-white w-full max-w-lg h-full flex flex-col border-l border-slate-200 shadow-2xl">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#111318]">Order History</h2>
            <p className="text-xs text-slate-500">Live shipment status &amp; digital receipts</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close orders drawer"
            className="p-2 rounded-lg text-slate-500 hover:text-[#111318] hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {!user ? (
            <div className="py-12 text-center space-y-4">
              <Package className="w-10 h-10 text-slate-400 mx-auto" strokeWidth={1.5} />
              <h3 className="font-display text-lg font-semibold text-[#111318]">
                Sign in to view your orders
              </h3>
              <p className="text-sm text-slate-500 max-w-xs mx-auto">
                Your receipts and delivery addresses are privately protected under your Google account.
              </p>
              <button
                type="button"
                onClick={() => void onSignIn()}
                className="px-5 py-2.5 text-sm font-medium text-white bg-[#111318] rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Sign in with Google
              </button>
            </div>
          ) : orders.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="font-display text-base font-semibold text-[#111318]">
                No orders placed yet
              </p>
              <p className="text-sm text-slate-500">
                Completed checkouts will appear here immediately with live status tracking.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map((order) => {
                const isExpanded = expandedOrderId === order.id;
                const lineItems = itemsByOrder[order.id] ?? [];
                return (
                  <div
                    key={order.id}
                    className="border border-slate-200 rounded-xl overflow-hidden bg-[#F5F6F8]"
                  >
                    <div className="p-4 bg-white">
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="font-mono text-xs font-medium text-[#111318] tabular-nums">
                          {order.orderNumber}
                        </span>
                        <span
                          className={`text-xs font-medium ${
                            order.status === 'cancelled'
                              ? 'text-[#B91C1C]'
                              : order.status === 'delivered'
                                ? 'text-[#0F766E]'
                                : 'text-[#1D4ED8]'
                          }`}
                        >
                          {STATUS_LABELS[order.status]}
                        </span>
                      </div>

                      <p className="text-sm font-medium text-[#111318] mb-1">
                        {order.itemSummary}
                      </p>

                      <div className="flex items-center justify-between text-xs text-slate-500 tabular-nums">
                        <span>
                          {formatOrderDate(order.createdAt)} · {order.paymentBrand} ····{' '}
                          {order.paymentLast4}
                        </span>
                        <span className="font-mono font-semibold text-[#111318]">
                          {formatCents(order.totalCents)}
                        </span>
                      </div>

                      <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => void toggleExpand(order.id)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-[#111318] cursor-pointer"
                        >
                          <span>{isExpanded ? 'Hide Receipt' : 'View Line Items'}</span>
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>

                        {order.status === 'confirmed' && (
                          <button
                            type="button"
                            disabled={cancellingId === order.id}
                            onClick={() => void handleCancel(order.id)}
                            className="text-xs font-medium text-[#B91C1C] hover:underline disabled:opacity-50 cursor-pointer"
                          >
                            {cancellingId === order.id ? 'Cancelling...' : 'Cancel Order'}
                          </button>
                        )}
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="p-4 border-t border-slate-200 space-y-2 text-xs">
                        <p className="text-slate-600">
                          Ship to: {order.shippingAddress}, {order.shippingCity}{' '}
                          {order.shippingPostalCode}, {order.shippingCountry}
                        </p>
                        {loadingItemsId === order.id ? (
                          <p className="text-slate-500">Loading items...</p>
                        ) : (
                          <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg bg-white">
                            {lineItems.map((line) => (
                              <div
                                key={line.id}
                                className="px-3 py-2 flex items-center justify-between gap-2"
                              >
                                <div>
                                  <p className="font-medium text-[#111318]">{line.productName}</p>
                                  <p className="text-slate-500">
                                    {line.finish} · Qty {line.quantity}
                                  </p>
                                </div>
                                <span className="font-mono text-[#111318] tabular-nums">
                                  {formatCents(line.lineTotalCents)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
