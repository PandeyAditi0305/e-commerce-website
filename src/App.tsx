import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { LogIn, LogOut, Search, SlidersHorizontal, Check } from 'lucide-react';
import { AdminInventoryModal } from './components/AdminInventoryModal';
import { CartCheckoutDrawer } from './components/CartCheckoutDrawer';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { OrdersDrawer } from './components/OrdersDrawer';
import { ProductCard } from './components/ProductCard';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ReviewsSection } from './components/ReviewsSection';
import {
  CANONICAL_PRODUCTS,
  CATEGORY_LABELS,
  INITIAL_EDITORIAL_REVIEWS,
} from './data/catalog';
import { ADMIN_EMAIL, auth, googleProvider } from './lib/firebase';
import {
  fetchOrderItems,
  markReviewHelpful,
  submitReview,
  subscribeToAllOrdersAdmin,
  subscribeToProducts,
  subscribeToReviews,
  subscribeToUserOrders,
} from './services/storeService';
import {
  SCHEMA_LIMITS,
  type CartItem,
  type HeadphoneProduct,
  type OrderRecord,
  type ProductCategory,
  type ProductReview,
} from './types/store';

type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'rating';

const BAG_STORAGE_KEY = 'klangwerk_bag_v1';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [products, setProducts] = useState<HeadphoneProduct[]>(CANONICAL_PRODUCTS);
  const [liveReviews, setLiveReviews] = useState<ProductReview[]>([]);
  const [userOrders, setUserOrders] = useState<OrderRecord[]>([]);
  const [adminOrders, setAdminOrders] = useState<OrderRecord[]>([]);
  const [verifiedProductIds, setVerifiedProductIds] = useState<Set<string>>(new Set());

  const [categoryFilter, setCategoryFilter] = useState<ProductCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');

  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(BAG_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage failure
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(BAG_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage failure
    }
  }, [cart]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    const unsubProducts = subscribeToProducts(
      (updated) => setProducts(updated),
      (err) => console.error('Catalog sync notice:', err),
    );
    const unsubReviews = subscribeToReviews(
      (updated) => setLiveReviews(updated),
      (err) => console.error('Reviews sync notice:', err),
    );
    return () => {
      unsubProducts();
      unsubReviews();
    };
  }, []);

  const isAdmin = Boolean(user?.emailVerified && user.email === ADMIN_EMAIL);

  useEffect(() => {
    if (!authReady || !user) {
      setUserOrders([]);
      setAdminOrders([]);
      setVerifiedProductIds(new Set());
      return;
    }

    const unsubUserOrders = subscribeToUserOrders(
      user.uid,
      (ordersList) => {
        setUserOrders(ordersList);
        // Check purchased product IDs for verified buyer badge on new reviews
        void Promise.all(
          ordersList
            .filter((o) => o.status !== 'cancelled')
            .slice(0, 10)
            .map((o) => fetchOrderItems(o.id).catch(() => [])),
        ).then((allLines) => {
          const ids = new Set<string>();
          allLines.flat().forEach((line) => ids.add(line.productId));
          setVerifiedProductIds(ids);
        });
      },
      (err) => console.error('Order sync notice:', err),
    );

    let unsubAdminOrders: (() => void) | undefined;
    if (isAdmin) {
      unsubAdminOrders = subscribeToAllOrdersAdmin(
        (allOrders) => setAdminOrders(allOrders),
        (err) => console.error('Admin orders notice:', err),
      );
    }

    return () => {
      unsubUserOrders();
      if (unsubAdminOrders) unsubAdminOrders();
    };
  }, [authReady, user, isAdmin]);

  useEffect(() => {
    if (!toastMsg) return;
    const timer = window.setTimeout(() => setToastMsg(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toastMsg]);

  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      console.error('Sign in aborted or failed:', err);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setAdminOpen(false);
  };

  const combinedReviews = useMemo(() => {
    return [...liveReviews, ...INITIAL_EDITORIAL_REVIEWS];
  }, [liveReviews]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      const matchesCat = categoryFilter === 'all' || p.category === categoryFilter;
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.tagline.toLowerCase().includes(q) ||
        p.driverType.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });

    if (sortBy === 'price-asc') {
      return [...list].sort((a, b) => a.priceCents - b.priceCents);
    }
    if (sortBy === 'price-desc') {
      return [...list].sort((a, b) => b.priceCents - a.priceCents);
    }
    if (sortBy === 'rating') {
      return [...list].sort((a, b) => {
        const avgA = a.ratingCount > 0 ? a.ratingSum / a.ratingCount : 0;
        const avgB = b.ratingCount > 0 ? b.ratingSum / b.ratingCount : 0;
        return avgB - avgA;
      });
    }
    return list;
  }, [products, categoryFilter, searchQuery, sortBy]);

  const totalWarehouseUnits = useMemo(
    () => products.reduce((sum, p) => sum + p.stockCount, 0),
    [products],
  );

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) ?? null,
    [products, selectedProductId],
  );

  const flagship = products[0] ?? CANONICAL_PRODUCTS[0];
  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);

  const addToCart = (product: HeadphoneProduct, finish: string, qty = 1) => {
    if (product.stockCount === 0) return;
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.productId === product.id && i.finish === finish);
      const maxAllowed = Math.min(SCHEMA_LIMITS.MAX_ORDER_QTY_PER_ITEM, product.stockCount);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = {
          ...next[idx],
          quantity: Math.min(maxAllowed, next[idx].quantity + qty),
        };
        return next;
      }
      return [
        ...prev,
        {
          productId: product.id,
          finish,
          quantity: Math.min(maxAllowed, Math.max(1, qty)),
        },
      ];
    });
    setToastMsg(`Added ${product.name} (${finish}) to your bag`);
  };

  const updateCartQty = (productId: string, finish: string, nextQty: number) => {
    if (nextQty <= 0) {
      removeCartItem(productId, finish);
      return;
    }
    const product = products.find((p) => p.id === productId);
    const maxAllowed = product
      ? Math.min(SCHEMA_LIMITS.MAX_ORDER_QTY_PER_ITEM, product.stockCount)
      : SCHEMA_LIMITS.MAX_ORDER_QTY_PER_ITEM;
    setCart((prev) =>
      prev.map((item) =>
        item.productId === productId && item.finish === finish
          ? { ...item, quantity: Math.min(maxAllowed, nextQty) }
          : item,
      ),
    );
  };

  const removeCartItem = (productId: string, finish: string) => {
    setCart((prev) =>
      prev.filter((item) => !(item.productId === productId && item.finish === finish)),
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F6F8] text-[#111318]">
      <Header
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
        onOpenOrders={() => setOrdersOpen(true)}
      />

      <main className="flex-1">
        {/* Section 1: Storefront Hero */}
        <Hero
          flagship={flagship}
          onInspectFlagship={(p) => setSelectedProductId(p.id)}
          onQuickAddFlagship={(p) => addToCart(p, p.finishes[0] ?? 'Standard', 1)}
        />

        {/* Section 2: Catalog & Live Inventory Grid */}
        <section id="headphones" className="max-w-7xl mx-auto px-6 py-14">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
            <div>
              <p className="text-xs font-medium text-slate-500 mb-2 tabular-nums">
                Precision Collection · {totalWarehouseUnits} units currently in warehouse stock
              </p>
              <h2
                className="font-display text-2xl sm:text-3xl font-semibold text-[#111318]"
                style={{ textWrap: 'balance' }}
              >
                Studio &amp; Wireless Headphones
              </h2>
            </div>

            {/* Account & Admin Toolbar (outside header per Top Bar Contract) */}
            <div className="flex flex-wrap items-center gap-3">
              {user ? (
                <div className="flex items-center gap-3 text-xs">
                  <span className="text-slate-600 font-medium">
                    Signed in as <span className="text-[#111318]">{user.displayName || user.email}</span>
                  </span>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setAdminOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>Inventory Console</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleSignIn()}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#111318] bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Sign in with Google</span>
                </button>
              )}
            </div>
          </div>

          {/* Filter Tabs + Search + Sort Bar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-8 mb-8 border-b border-slate-200">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {(Object.keys(CATEGORY_LABELS) as Array<ProductCategory | 'all'>).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    categoryFilter === cat
                      ? 'bg-[#111318] text-white'
                      : 'bg-white text-slate-600 border border-slate-200 hover:text-[#111318]'
                  }`}
                >
                  {CATEGORY_LABELS[cat]}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3">
              <div className="relative flex-1 sm:w-56">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search model or SKU..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              <select
                aria-label="Sort headphones"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8] cursor-pointer"
              >
                <option value="featured">Sort: Featured</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="rating">Highest Rated</option>
              </select>
            </div>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
              <p className="font-display text-lg font-semibold text-[#111318] mb-2">
                No models match your filter
              </p>
              <p className="text-sm text-slate-500 mb-5">
                Clear your search query or switch back to all headphone categories.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCategoryFilter('all');
                  setSearchQuery('');
                }}
                className="px-4 py-2 text-xs font-medium text-white bg-[#111318] rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onSelect={(p) => setSelectedProductId(p.id)}
                  onAddToCart={(p, finish) => addToCart(p, finish, 1)}
                />
              ))}
            </div>
          )}
        </section>

        {/* Section 3: Verified Listener Reviews */}
        <ReviewsSection
          products={products}
          reviews={combinedReviews}
          user={user}
          onOpenProductReviews={(p) => setSelectedProductId(p.id)}
          onMarkHelpful={(id) => markReviewHelpful(id)}
        />

        {/* Section 4: Acoustic Craftsmanship & Security Assurance */}
        <section id="engineering" className="border-t border-slate-200 bg-[#F5F6F8]">
          <div className="max-w-7xl mx-auto px-6 py-16">
            <div className="max-w-2xl mb-10">
              <p className="text-xs font-medium text-slate-500 mb-2">
                Acoustic Standards &amp; Fulfillment
              </p>
              <h2
                className="font-display text-2xl sm:text-3xl font-semibold text-[#111318]"
                style={{ textWrap: 'balance' }}
              >
                Engineered for Longevity, Sold with Transparency
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
              <div className="bg-white border border-slate-200 rounded-xl p-6">
                <h3 className="text-base font-semibold text-[#111318] mb-2">
                  01. Pair-Matched Transducers
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Every left and right driver pair is swept in an anechoic chamber and matched within 0.5 dB across the audible spectrum before serial assignment.
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-6">
                <h3 className="text-base font-semibold text-[#111318] mb-2">
                  02. Atomic Inventory Reservation
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Warehouse stock counts sync directly with our ledger in real time. Checkout transactions verify and allocate your serial batch atomically.
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-6">
                <h3 className="text-base font-semibold text-[#111318] mb-2">
                  03. Serviceable Modular Parts
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Earpads, suspension straps, and detachable cables are secured with standard Torx fasteners—built to be serviced, never discarded.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-display font-semibold text-[#111318]">Klangwerk Acoustics</span>
            <span aria-hidden="true">·</span>
            <span>Precision Audio Instruments</span>
            <span aria-hidden="true">·</span>
            <span>© {new Date().getFullYear()} Klangwerk GmbH</span>
          </div>
          <div className="flex items-center gap-5">
            <a href="#headphones" className="hover:text-[#111318] transition-colors">
              Catalog
            </a>
            <a href="#reviews" className="hover:text-[#111318] transition-colors">
              Reviews
            </a>
            <button
              type="button"
              onClick={() => setOrdersOpen(true)}
              className="hover:text-[#111318] transition-colors cursor-pointer"
            >
              Order Lookup
            </button>
          </div>
        </div>
      </footer>

      {/* Toast confirmation on Add to Bag */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-40 bg-[#111318] text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-3 text-xs">
          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
          <button
            type="button"
            onClick={() => {
              setToastMsg(null);
              setCartOpen(true);
            }}
            className="font-semibold text-blue-300 hover:text-white underline underline-offset-2 whitespace-nowrap cursor-pointer"
          >
            Open Bag
          </button>
        </div>
      )}

      {/* Product Detail & Review Modal */}
      <ProductDetailModal
        product={selectedProduct}
        reviews={combinedReviews}
        user={user}
        verifiedProductIds={verifiedProductIds}
        onClose={() => setSelectedProductId(null)}
        onAddToCart={addToCart}
        onSignIn={handleSignIn}
        onSubmitReview={async (params) => {
          if (!user) return;
          await submitReview({ ...params, user });
        }}
        onMarkHelpful={markReviewHelpful}
      />

      {/* Cart & Secure Checkout Slide-Over */}
      <CartCheckoutDrawer
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        products={products}
        user={user}
        onSignIn={handleSignIn}
        onUpdateQty={updateCartQty}
        onRemoveItem={removeCartItem}
        onClearCart={() => setCart([])}
        onOpenOrders={() => setOrdersOpen(true)}
      />

      {/* Customer Orders Drawer */}
      <OrdersDrawer
        isOpen={ordersOpen}
        onClose={() => setOrdersOpen(false)}
        user={user}
        orders={userOrders}
        onSignIn={handleSignIn}
      />

      {/* Admin Inventory & Fulfillment Console */}
      <AdminInventoryModal
        isOpen={adminOpen}
        onClose={() => setAdminOpen(false)}
        products={products}
        orders={adminOrders}
      />
    </div>
  );
}
