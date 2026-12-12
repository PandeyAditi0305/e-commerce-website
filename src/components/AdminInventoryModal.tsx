import React, { useState } from 'react';
import { Minus, Plus, RefreshCw, X } from 'lucide-react';
import type { HeadphoneProduct, OrderRecord, OrderStatus } from '../types/store';
import {
  adminSyncCatalog,
  adminUpdateOrderStatus,
  adminUpdateStock,
} from '../services/storeService';
import { formatCents } from '../utils/format';

interface AdminInventoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: HeadphoneProduct[];
  orders: OrderRecord[];
}

const ORDER_STATUSES: OrderStatus[] = [
  'confirmed',
  'preparing',
  'shipped',
  'delivered',
  'cancelled',
];

export const AdminInventoryModal: React.FC<AdminInventoryModalProps> = ({
  isOpen,
  onClose,
  products,
  orders,
}) => {
  const [syncing, setSyncing] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSyncCatalog = async () => {
    setSyncing(true);
    setStatusMsg(null);
    try {
      await adminSyncCatalog();
      setStatusMsg('Catalog and baseline inventory synchronized to Firestore.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Sync failed.');
    } finally {
      setSyncing(false);
    }
  };

  const handleStockChange = async (product: HeadphoneProduct, nextStock: number) => {
    setUpdatingId(product.id);
    setStatusMsg(null);
    try {
      await adminUpdateStock(product, nextStock);
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Warehouse Inventory Console"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-4xl w-full max-h-[88vh] flex flex-col shadow-xl">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#111318]">
              Warehouse Inventory &amp; Fulfillment
            </h2>
            <p className="text-xs text-slate-500">
              Updates propagate to all storefront visitors in real time.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={syncing}
              onClick={() => void handleSyncCatalog()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#111318] rounded-lg hover:bg-slate-800 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? 'Syncing...' : 'Sync Baseline Catalog'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close inventory console"
              className="p-2 rounded-lg text-slate-500 hover:text-[#111318] hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-8">
          {statusMsg && (
            <p className="text-xs font-medium text-[#0F766E] bg-teal-50 border border-teal-200 rounded-lg px-4 py-2.5">
              {statusMsg}
            </p>
          )}

          <div>
            <h3 className="text-sm font-semibold text-[#111318] mb-3">Live SKU Stock Levels</h3>
            <div className="border border-slate-200 rounded-xl divide-y divide-slate-200">
              {products.map((product) => (
                <div
                  key={product.id}
                  className="px-4 py-3 flex flex-wrap items-center justify-between gap-4"
                >
                  <div>
                    <p className="text-sm font-medium text-[#111318]">{product.name}</p>
                    <p className="text-xs text-slate-500 font-mono tabular-nums">
                      {product.sku} · {formatCents(product.priceCents)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={updatingId === product.id || product.stockCount === 0}
                      onClick={() => void handleStockChange(product, product.stockCount - 1)}
                      className="p-2 border border-slate-200 rounded-lg hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                      aria-label={`Decrease stock for ${product.name}`}
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-12 text-center font-mono text-sm font-semibold tabular-nums">
                      {product.stockCount}
                    </span>
                    <button
                      type="button"
                      disabled={updatingId === product.id}
                      onClick={() => void handleStockChange(product, product.stockCount + 1)}
                      className="p-2 border border-slate-200 rounded-lg hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                      aria-label={`Increase stock for ${product.name}`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={updatingId === product.id}
                      onClick={() => void handleStockChange(product, product.stockCount + 5)}
                      className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-[#F5F6F8] border border-slate-200 rounded-lg hover:bg-slate-200 cursor-pointer tabular-nums"
                    >
                      +5 Restock
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[#111318] mb-3">
              Customer Orders ({orders.length})
            </h3>
            {orders.length === 0 ? (
              <p className="text-sm text-slate-500">No orders recorded yet.</p>
            ) : (
              <div className="border border-slate-200 rounded-xl divide-y divide-slate-200">
                {orders.map((order) => (
                  <div
                    key={order.id}
                    className="px-4 py-3 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-sm font-medium text-[#111318]">
                        <span className="font-mono">{order.orderNumber}</span> · {order.customerName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {order.itemSummary} ·{' '}
                        <span className="font-mono tabular-nums">{formatCents(order.totalCents)}</span>
                      </p>
                    </div>
                    <select
                      value={order.status}
                      onChange={(e) =>
                        void adminUpdateOrderStatus(order.id, e.target.value as OrderStatus)
                      }
                      className="px-3 py-1.5 text-xs font-medium bg-[#F5F6F8] border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8] cursor-pointer"
                    >
                      {ORDER_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
