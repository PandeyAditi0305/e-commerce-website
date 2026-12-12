import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Lock, Minus, Plus, ShieldCheck, Trash2, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  SCHEMA_LIMITS,
  type CartItem,
  type HeadphoneProduct,
  type OrderRecord,
  type PaymentMethod,
  type ShippingDetails,
} from '../types/store';
import {
  loadUserPrivateProfile,
  placeOrderTransaction,
} from '../services/storeService';
import {
  detectCardBrand,
  formatCardNumberInput,
  formatCents,
  formatExpiryInput,
} from '../utils/format';
import { ProductImage } from './ProductImage';

interface CartCheckoutDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cart: CartItem[];
  products: HeadphoneProduct[];
  user: User | null;
  onSignIn: () => Promise<void>;
  onUpdateQty: (productId: string, finish: string, nextQty: number) => void;
  onRemoveItem: (productId: string, finish: string) => void;
  onClearCart: () => void;
  onOpenOrders: () => void;
}

type DrawerStep = 'bag' | 'checkout' | 'confirmed';

export const CartCheckoutDrawer: React.FC<CartCheckoutDrawerProps> = ({
  isOpen,
  onClose,
  cart,
  products,
  user,
  onSignIn,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onOpenOrders,
}) => {
  const [step, setStep] = useState<DrawerStep>('bag');
  const [shipping, setShipping] = useState<ShippingDetails>({
    customerName: '',
    customerEmail: '',
    shippingAddress: '',
    shippingCity: '',
    shippingPostalCode: '',
    shippingCountry: 'United States',
  });
  const [saveProfile, setSaveProfile] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('card_tokenized');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  useEffect(() => {
    if (!isOpen) {
      if (step === 'confirmed') {
        setStep('bag');
        setConfirmedOrder(null);
      }
      setErrorMsg(null);
    }
  }, [isOpen, step]);

  useEffect(() => {
    if (!user) return;
    setShipping((prev) => ({
      ...prev,
      customerName: prev.customerName || user.displayName || '',
      customerEmail: prev.customerEmail || user.email || '',
    }));
    void loadUserPrivateProfile(user.uid)
      .then((profile) => {
        if (profile) {
          setShipping({
            customerName: profile.fullName || user.displayName || '',
            customerEmail: profile.email || user.email || '',
            shippingAddress: profile.defaultAddress,
            shippingCity: profile.defaultCity,
            shippingPostalCode: profile.defaultPostalCode,
            shippingCountry: profile.defaultCountry,
          });
        }
      })
      .catch(() => {
        // Ignore if profile doesn't exist yet
      });
  }, [user]);

  const productMap = useMemo(() => {
    const map = new Map<string, HeadphoneProduct>();
    products.forEach((p) => map.set(p.id, p));
    return map;
  }, [products]);

  const enrichedCart = useMemo(() => {
    return cart
      .map((item) => {
        const product = productMap.get(item.productId);
        if (!product) return null;
        return { item, product };
      })
      .filter((entry): entry is { item: CartItem; product: HeadphoneProduct } => entry !== null);
  }, [cart, productMap]);

  const subtotalCents = useMemo(
    () => enrichedCart.reduce((sum, entry) => sum + entry.product.priceCents * entry.item.quantity, 0),
    [enrichedCart],
  );
  const shippingCents = subtotalCents === 0 ? 0 : subtotalCents >= 25000 ? 0 : 1800;
  const taxCents = Math.round(subtotalCents * 0.08);
  const totalCents = subtotalCents + shippingCents + taxCents;

  const hasStockConflict = enrichedCart.some(
    ({ item, product }) => product.stockCount < item.quantity || product.stockCount === 0,
  );

  if (!isOpen) return null;

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!user) {
      setErrorMsg('Please sign in with Google to place your order.');
      return;
    }
    if (hasStockConflict) {
      setErrorMsg('Adjust quantities to match live warehouse stock before placing order.');
      return;
    }

    let paymentLast4 = '4821';
    let paymentBrand = 'Express Pay';

    if (paymentMethod === 'card_tokenized') {
      const digits = cardNumber.replace(/\D/g, '');
      if (digits.length < 13 || digits.length > 16) {
        setErrorMsg('Enter a valid 13–16 digit card number.');
        return;
      }
      if (!/^\d{2}\/\d{2}$/.test(cardExpiry)) {
        setErrorMsg('Enter card expiry in MM/YY format.');
        return;
      }
      if (!/^\d{3,4}$/.test(cardCvc)) {
        setErrorMsg('Enter a valid 3 or 4 digit security code.');
        return;
      }
      paymentLast4 = digits.slice(-4);
      paymentBrand = detectCardBrand(digits);
    }

    try {
      setSubmitting(true);
      const order = await placeOrderTransaction({
        user,
        items: cart,
        shipping,
        payment: {
          paymentMethod,
          paymentLast4,
          paymentBrand,
        },
        saveProfile,
      });
      setConfirmedOrder(order);
      setCardNumber('');
      setCardExpiry('');
      setCardCvc('');
      onClearCart();
      setStep('confirmed');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Checkout failed. Please review your details.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag and Checkout"
    >
      <div className="bg-white w-full max-w-lg h-full flex flex-col border-l border-slate-200 shadow-2xl">
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#111318]">
              {step === 'bag'
                ? 'Your Bag'
                : step === 'checkout'
                  ? 'Secure Checkout'
                  : 'Order Confirmed'}
            </h2>
            <p className="text-xs text-slate-500">
              {step === 'bag'
                ? 'Inventory reserved upon checkout completion'
                : step === 'checkout'
                  ? '256-bit TLS encrypted · Card tokenized client-side'
                  : 'Receipt & warehouse dispatch summary'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bag drawer"
            className="p-2 rounded-lg text-slate-500 hover:text-[#111318] hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {step === 'confirmed' && confirmedOrder ? (
            <div className="space-y-6">
              <div className="bg-[#F5F6F8] border border-slate-200 rounded-xl p-6">
                <div className="flex items-center gap-3 mb-3">
                  <CheckCircle2 className="w-6 h-6 text-[#0F766E]" />
                  <div>
                    <p className="text-xs font-medium text-[#0F766E]">
                      Order #{confirmedOrder.orderNumber} Confirmed
                    </p>
                    <h3 className="font-display text-lg font-semibold text-[#111318]">
                      Preparing Shipment
                    </h3>
                  </div>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Warehouse stock has been atomically allocated for your order. Confirmation details have been saved to your account.
                </p>
              </div>

              <div className="border border-slate-200 rounded-xl divide-y divide-slate-200 text-sm">
                <div className="px-4 py-3 flex justify-between gap-4">
                  <span className="text-slate-500">Items</span>
                  <span className="font-medium text-[#111318] text-right">{confirmedOrder.itemSummary}</span>
                </div>
                <div className="px-4 py-3 flex justify-between gap-4">
                  <span className="text-slate-500">Ship To</span>
                  <span className="text-[#111318] text-right">
                    {confirmedOrder.shippingAddress}, {confirmedOrder.shippingCity}{' '}
                    {confirmedOrder.shippingPostalCode}
                  </span>
                </div>
                <div className="px-4 py-3 flex justify-between gap-4">
                  <span className="text-slate-500">Payment</span>
                  <span className="font-mono text-[#111318] tabular-nums">
                    {confirmedOrder.paymentBrand} ···· {confirmedOrder.paymentLast4}
                  </span>
                </div>
                <div className="px-4 py-3 flex justify-between gap-4 font-semibold">
                  <span className="text-[#111318]">Total Paid</span>
                  <span className="font-mono text-[#111318] tabular-nums">
                    {formatCents(confirmedOrder.totalCents)}
                  </span>
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenOrders();
                  }}
                  className="flex-1 py-3 px-4 text-sm font-medium text-white bg-[#111318] rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Track Order Status
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="py-3 px-4 text-sm font-medium text-slate-700 bg-[#F5F6F8] border border-slate-200 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  Continue Shopping
                </button>
              </div>
            </div>
          ) : enrichedCart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <p className="font-display text-lg font-semibold text-[#111318] mb-2">
                Your bag is empty
              </p>
              <p className="text-sm text-slate-500 max-w-xs mb-6">
                Explore our studio open-back, wireless ANC, and in-ear models to start an order.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 text-sm font-medium text-white bg-[#111318] rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Browse Headphones
              </button>
            </div>
          ) : step === 'bag' ? (
            <div className="space-y-4">
              {enrichedCart.map(({ item, product }) => {
                const maxAllowed = Math.min(SCHEMA_LIMITS.MAX_ORDER_QTY_PER_ITEM, product.stockCount);
                const overStock = item.quantity > product.stockCount;
                return (
                  <div
                    key={`${item.productId}-${item.finish}`}
                    className="flex gap-4 p-4 bg-[#F5F6F8] border border-slate-200 rounded-xl"
                  >
                    <div className="w-20 h-20 rounded-lg overflow-hidden bg-[#EAECEF] shrink-0 border border-slate-200">
                      <ProductImage src={product.imageUrl} alt={product.name} title={product.name} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-[#111318] truncate">
                            {product.name}
                          </h3>
                          <p className="text-xs text-slate-500 truncate">{item.finish}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.productId, item.finish)}
                          aria-label={`Remove ${product.name}`}
                          className="p-1 text-slate-400 hover:text-[#B91C1C] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {overStock && (
                        <p className="text-xs font-medium text-[#B91C1C] mt-1">
                          {product.stockCount === 0
                            ? 'Sold out — remove item to continue'
                            : `Live stock changed: only ${product.stockCount} left`}
                        </p>
                      )}

                      <div className="flex items-center justify-between mt-3">
                        <div className="inline-flex items-center bg-white border border-slate-200 rounded-lg">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.productId, item.finish, item.quantity - 1)}
                            aria-label="Decrease quantity"
                            className="p-1.5 text-slate-600 hover:text-[#111318] cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-8 text-center text-xs font-medium tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            disabled={item.quantity >= maxAllowed}
                            onClick={() => onUpdateQty(item.productId, item.finish, item.quantity + 1)}
                            aria-label="Increase quantity"
                            className="p-1.5 text-slate-600 hover:text-[#111318] disabled:opacity-40 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <span className="font-mono text-sm font-medium text-[#111318] tabular-nums">
                          {formatCents(product.priceCents * item.quantity)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}

              <div className="pt-4 border-t border-slate-200 text-xs text-slate-600">
                {subtotalCents >= 25000 ? (
                  <p className="text-[#0F766E] font-medium">
                    Qualifies for complimentary insured express shipping.
                  </p>
                ) : (
                  <p className="tabular-nums">
                    Add {formatCents(25000 - subtotalCents)} more for complimentary express shipping.
                  </p>
                )}
              </div>
            </div>
          ) : (
            <form id="checkout-form" onSubmit={handleCheckoutSubmit} className="space-y-6">
              {!user && (
                <div className="p-4 bg-[#F5F6F8] border border-slate-200 rounded-xl space-y-3">
                  <p className="text-xs font-medium text-[#111318]">
                    Verified Account Required for Order Protection
                  </p>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Sign in with Google so your order receipt, shipping tracking, and private address remain isolated to your account.
                  </p>
                  <button
                    type="button"
                    onClick={() => void onSignIn()}
                    className="w-full py-2.5 px-4 text-sm font-medium text-white bg-[#111318] rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    Continue with Google
                  </button>
                </div>
              )}

              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-[#111318]">Shipping Destination</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    maxLength={SCHEMA_LIMITS.MAX_CUSTOMER_NAME}
                    value={shipping.customerName}
                    onChange={(e) => setShipping({ ...shipping, customerName: e.target.value })}
                    placeholder="Full name"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  />
                  <input
                    type="email"
                    required
                    maxLength={SCHEMA_LIMITS.MAX_EMAIL}
                    value={shipping.customerEmail}
                    onChange={(e) => setShipping({ ...shipping, customerEmail: e.target.value })}
                    placeholder="Email for receipt"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
                <input
                  type="text"
                  required
                  maxLength={SCHEMA_LIMITS.MAX_ADDRESS}
                  value={shipping.shippingAddress}
                  onChange={(e) => setShipping({ ...shipping, shippingAddress: e.target.value })}
                  placeholder="Street address, apartment or studio suite"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                />
                <div className="grid grid-cols-3 gap-3">
                  <input
                    type="text"
                    required
                    maxLength={SCHEMA_LIMITS.MAX_CITY}
                    value={shipping.shippingCity}
                    onChange={(e) => setShipping({ ...shipping, shippingCity: e.target.value })}
                    placeholder="City"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  />
                  <input
                    type="text"
                    required
                    maxLength={SCHEMA_LIMITS.MAX_POSTAL}
                    value={shipping.shippingPostalCode}
                    onChange={(e) =>
                      setShipping({ ...shipping, shippingPostalCode: e.target.value })
                    }
                    placeholder="Postal code"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  />
                  <input
                    type="text"
                    required
                    maxLength={SCHEMA_LIMITS.MAX_COUNTRY}
                    value={shipping.shippingCountry}
                    onChange={(e) => setShipping({ ...shipping, shippingCountry: e.target.value })}
                    placeholder="Country"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
                {user && (
                  <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={saveProfile}
                      onChange={(e) => setSaveProfile(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    <span>Save shipping address securely to my private profile</span>
                  </label>
                )}
              </div>

              <div className="space-y-3 pt-4 border-t border-slate-200">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#111318]">Payment Method</h3>
                  <span className="inline-flex items-center gap-1 text-xs text-[#0F766E]">
                    <Lock className="w-3.5 h-3.5" />
                    <span>Tokenized</span>
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('card_tokenized')}
                    className={`py-2 px-3 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      paymentMethod === 'card_tokenized'
                        ? 'bg-[#111318] text-white border-[#111318]'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    Credit / Debit Card
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('express_pay')}
                    className={`py-2 px-3 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      paymentMethod === 'express_pay'
                        ? 'bg-[#111318] text-white border-[#111318]'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    Express Pay Token
                  </button>
                </div>

                {paymentMethod === 'card_tokenized' ? (
                  <div className="space-y-3 p-4 bg-[#F5F6F8] border border-slate-200 rounded-xl">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={cardNumber}
                      onChange={(e) => setCardNumber(formatCardNumberInput(e.target.value))}
                      placeholder="Card number (e.g. 4242 4242 4242 4242)"
                      className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8] tabular-nums"
                    />
                    <div className="grid grid-cols-2 gap-3">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={cardExpiry}
                        onChange={(e) => setCardExpiry(formatExpiryInput(e.target.value))}
                        placeholder="MM/YY"
                        className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8] tabular-nums"
                      />
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        value={cardCvc}
                        onChange={(e) => setCardCvc(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        placeholder="CVC"
                        className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8] tabular-nums"
                      />
                    </div>
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      Raw card numbers and CVC codes are tokenized client-side and never written to the database.
                    </p>
                  </div>
                ) : (
                  <div className="p-4 bg-[#F5F6F8] border border-slate-200 rounded-xl text-xs text-slate-600 flex items-center justify-between">
                    <span>Verified Express Pay Wallet Token</span>
                    <span className="font-mono font-medium text-[#111318]">···· 4821</span>
                  </div>
                )}
              </div>

              {errorMsg && (
                <p className="text-xs font-medium text-[#B91C1C] bg-red-50 border border-red-200 rounded-lg p-3">
                  {errorMsg}
                </p>
              )}
            </form>
          )}
        </div>

        {/* Drawer Footer */}
        {step !== 'confirmed' && enrichedCart.length > 0 && (
          <div className="p-6 border-t border-slate-200 bg-[#F5F6F8] space-y-4">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatCents(subtotalCents)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Insured Express Shipping</span>
                <span className="font-mono tabular-nums">
                  {shippingCents === 0 ? 'Complimentary' : formatCents(shippingCents)}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Estimated Tax (8%)</span>
                <span className="font-mono tabular-nums">{formatCents(taxCents)}</span>
              </div>
              <div className="flex justify-between font-semibold text-[#111318] pt-2 border-t border-slate-200">
                <span>Total</span>
                <span className="font-mono tabular-nums">{formatCents(totalCents)}</span>
              </div>
            </div>

            {step === 'bag' ? (
              <button
                type="button"
                disabled={hasStockConflict}
                onClick={() => setStep('checkout')}
                className="w-full py-3 px-4 text-sm font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {hasStockConflict ? 'Resolve Stock Conflicts Above' : 'Proceed to Secure Checkout'}
              </button>
            ) : (
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setStep('bag');
                  }}
                  className="px-4 py-3 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  form="checkout-form"
                  disabled={submitting || !user || hasStockConflict}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 text-sm font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors cursor-pointer tabular-nums"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>
                    {submitting ? 'Authorizing & Reserving Stock...' : `Place Order · ${formatCents(totalCents)}`}
                  </span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
