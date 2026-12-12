import React, { useEffect, useState } from 'react';
import { Check, Minus, Plus, Star, ThumbsUp, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import { CATEGORY_LABELS } from '../data/catalog';
import { SCHEMA_LIMITS, type HeadphoneProduct, type ProductReview } from '../types/store';
import { formatCents, formatReviewDate, getAverageRating } from '../utils/format';
import { ProductImage } from './ProductImage';

interface ProductDetailModalProps {
  product: HeadphoneProduct | null;
  reviews: ProductReview[];
  user: User | null;
  verifiedProductIds: Set<string>;
  onClose: () => void;
  onAddToCart: (product: HeadphoneProduct, finish: string, quantity: number) => void;
  onSignIn: () => Promise<void>;
  onSubmitReview: (params: {
    product: HeadphoneProduct;
    rating: number;
    title: string;
    body: string;
    finishPurchased: string;
    verifiedPurchase: boolean;
  }) => Promise<void>;
  onMarkHelpful: (reviewId: string) => Promise<void>;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  reviews,
  user,
  verifiedProductIds,
  onClose,
  onAddToCart,
  onSignIn,
  onSubmitReview,
  onMarkHelpful,
}) => {
  const [selectedFinish, setSelectedFinish] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewBody, setReviewBody] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewSuccess, setReviewSuccess] = useState(false);
  const [helpfulClickedIds, setHelpfulClickedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (product) {
      setSelectedFinish(product.finishes[0] ?? 'Standard');
      setQuantity(1);
      setReviewError(null);
      setReviewSuccess(false);
    }
  }, [product]);

  if (!product) return null;

  const productReviews = reviews.filter((r) => r.productId === product.id);
  const avg = getAverageRating(product.ratingSum, product.ratingCount);
  const maxAllowed = Math.min(SCHEMA_LIMITS.MAX_ORDER_QTY_PER_ITEM, product.stockCount);
  const isOut = product.stockCount === 0;
  const isLow = product.stockCount > 0 && product.stockCount <= product.lowStockThreshold;
  const hasPurchased = verifiedProductIds.has(product.id);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewError(null);
    setReviewSuccess(false);
    if (!user) return;

    try {
      setSubmittingReview(true);
      await onSubmitReview({
        product,
        rating,
        title: reviewTitle,
        body: reviewBody,
        finishPurchased: selectedFinish || product.finishes[0] || 'Standard',
        verifiedPurchase: hasPurchased,
      });
      setReviewTitle('');
      setReviewBody('');
      setRating(5);
      setReviewSuccess(true);
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Could not publish review.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleHelpful = async (rev: ProductReview) => {
    if (rev.isSeedEditorial || helpfulClickedIds.has(rev.id) || !user) return;
    setHelpfulClickedIds((prev) => new Set(prev).add(rev.id));
    try {
      await onMarkHelpful(rev.id);
    } catch {
      // ignore duplicate error
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-5xl w-full max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-6 py-4 flex items-center justify-between">
          <div className="text-xs text-slate-500">
            {CATEGORY_LABELS[product.category]} · {product.sku}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product details"
            className="p-2 rounded-lg text-slate-500 hover:text-[#111318] hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Contiguous Purchase Module */}
        <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 border-b border-slate-200">
          <div className="lg:col-span-6 space-y-6">
            <div className="aspect-[4/3] rounded-xl overflow-hidden bg-[#EAECEF] border border-slate-200">
              <ProductImage
                src={product.imageUrl}
                alt={product.name}
                title={product.name}
              />
            </div>

            <div className="border border-slate-200 rounded-xl divide-y divide-slate-200 text-sm">
              <div className="px-4 py-3 flex items-center justify-between">
                <span className="text-slate-500">Transducer</span>
                <span className="font-medium text-[#111318]">{product.driverType}</span>
              </div>
              <div className="px-4 py-3 flex items-center justify-between">
                <span className="text-slate-500">Impedance</span>
                <span className="font-mono text-[#111318] tabular-nums">{product.impedanceOhms} Ω</span>
              </div>
              <div className="px-4 py-3 flex items-center justify-between">
                <span className="text-slate-500">Frequency Response</span>
                <span className="font-mono text-[#111318] tabular-nums">{product.frequencyRange}</span>
              </div>
              <div className="px-4 py-3 flex items-center justify-between">
                <span className="text-slate-500">Weight</span>
                <span className="font-mono text-[#111318] tabular-nums">{product.weightGrams} g</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 flex flex-col justify-between gap-6">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-600 mb-2 tabular-nums">
                <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                <span className="font-semibold text-[#111318]">{avg}</span>
                <span>({product.ratingCount} reviews)</span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span
                  className={
                    isOut
                      ? 'font-medium text-[#B91C1C]'
                      : isLow
                        ? 'font-medium text-[#B45309]'
                        : 'font-medium text-[#0F766E]'
                  }
                >
                  {isOut
                    ? 'Out of Stock'
                    : isLow
                      ? `Low Stock — ${product.stockCount} units remaining`
                      : `In Stock — ${product.stockCount} units available`}
                </span>
              </div>

              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#111318] mb-2">
                {product.name}
              </h2>
              <p className="font-mono text-2xl font-medium text-[#111318] tabular-nums mb-4">
                {formatCents(product.priceCents)}
              </p>
              <p className="text-sm text-slate-600 leading-relaxed mb-6">
                {product.description}
              </p>

              {/* Finish Selector */}
              <div className="mb-6">
                <p className="text-xs font-medium text-slate-700 mb-2.5">
                  Select Finish: <span className="text-[#111318]">{selectedFinish}</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {product.finishes.map((finish) => {
                    const active = selectedFinish === finish;
                    return (
                      <button
                        key={finish}
                        type="button"
                        onClick={() => setSelectedFinish(finish)}
                        className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-[#111318] text-white border-[#111318]'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                        }`}
                      >
                        {finish}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="pt-5 border-t border-slate-200 space-y-4">
              <div className="flex items-center gap-4">
                <div className="inline-flex items-center border border-slate-200 rounded-lg bg-[#F5F6F8]">
                  <button
                    type="button"
                    disabled={isOut || quantity <= 1}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="p-2.5 text-slate-700 hover:text-[#111318] disabled:opacity-40 cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-10 text-center text-sm font-medium tabular-nums">
                    {isOut ? 0 : quantity}
                  </span>
                  <button
                    type="button"
                    disabled={isOut || quantity >= maxAllowed}
                    onClick={() => setQuantity((q) => Math.min(maxAllowed, q + 1))}
                    aria-label="Increase quantity"
                    className="p-2.5 text-slate-700 hover:text-[#111318] disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={isOut}
                  onClick={() => {
                    onAddToCart(product, selectedFinish || product.finishes[0] || 'Standard', quantity);
                    onClose();
                  }}
                  className="flex-1 py-3 px-5 text-sm font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
                >
                  {isOut
                    ? 'Currently Sold Out'
                    : `Add to Bag — ${formatCents(product.priceCents * quantity)}`}
                </button>
              </div>
              <p className="text-xs text-slate-500">
                Free insured express shipping on orders over $250 · 45-day home audition
              </p>
            </div>
          </div>
        </div>

        {/* Product Reviews + Write a Review */}
        <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7">
            <h3 className="font-display text-lg font-semibold text-[#111318] mb-1">
              Customer Reviews ({productReviews.length})
            </h3>
            <p className="text-xs text-slate-500 mb-5">
              Feedback from verified listeners and studio engineers.
            </p>

            {productReviews.length === 0 ? (
              <div className="border border-slate-200 rounded-xl p-6 text-sm text-slate-600">
                No reviews published for this model yet. Share the first acoustic impression.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl">
                {productReviews.map((rev) => (
                  <div key={rev.id} className="p-5">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-1">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`w-3.5 h-3.5 ${
                              i < rev.rating ? 'fill-amber-500 text-amber-500' : 'text-slate-200'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-xs text-slate-500 tabular-nums">
                        {formatReviewDate(rev.createdAt)}
                      </span>
                    </div>

                    <h4 className="text-sm font-semibold text-[#111318] mb-1.5">{rev.title}</h4>
                    <p className="text-sm text-slate-600 leading-relaxed mb-3">{rev.body}</p>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-slate-700">{rev.authorName}</span>
                        <span aria-hidden="true">·</span>
                        <span>{rev.finishPurchased}</span>
                        {rev.verifiedPurchase && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#0F766E] font-medium">Verified Buyer</span>
                          </>
                        )}
                      </div>

                      {!rev.isSeedEditorial && (
                        <button
                          type="button"
                          disabled={!user || helpfulClickedIds.has(rev.id)}
                          onClick={() => handleHelpful(rev)}
                          className="inline-flex items-center gap-1.5 text-xs text-slate-600 hover:text-[#111318] disabled:opacity-50 cursor-pointer tabular-nums"
                        >
                          <ThumbsUp className="w-3.5 h-3.5" />
                          <span>Helpful ({rev.helpfulCount})</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-5">
            <div className="bg-[#F5F6F8] border border-slate-200 rounded-xl p-5">
              <h3 className="font-display text-base font-semibold text-[#111318] mb-1">
                Write a Review
              </h3>
              <p className="text-xs text-slate-600 mb-4">
                Your rating updates this model&apos;s aggregate score in real time.
              </p>

              {!user ? (
                <div className="space-y-3">
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Sign in with Google to submit a verified listener review.
                  </p>
                  <button
                    type="button"
                    onClick={() => void onSignIn()}
                    className="w-full py-2.5 px-4 text-sm font-medium text-white bg-[#111318] rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    Sign in with Google to Review
                  </button>
                </div>
              ) : (
                <form onSubmit={handleReviewSubmit} className="space-y-4">
                  <div>
                    <span className="block text-xs font-medium text-slate-700 mb-1.5">
                      Rating
                    </span>
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRating(star)}
                          aria-label={`Rate ${star} stars`}
                          className="p-1 cursor-pointer"
                        >
                          <Star
                            className={`w-5 h-5 ${
                              star <= rating ? 'fill-amber-500 text-amber-500' : 'text-slate-300'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Headline
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={SCHEMA_LIMITS.MAX_REVIEW_TITLE}
                      value={reviewTitle}
                      onChange={(e) => setReviewTitle(e.target.value)}
                      placeholder="Sum up your listening experience"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Review Details
                    </label>
                    <textarea
                      required
                      rows={4}
                      maxLength={SCHEMA_LIMITS.MAX_REVIEW_BODY}
                      value={reviewBody}
                      onChange={(e) => setReviewBody(e.target.value)}
                      placeholder="Comment on tonal balance, isolation, comfort, or build quality..."
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8] resize-none"
                    />
                  </div>

                  {reviewError && (
                    <p className="text-xs font-medium text-[#B91C1C]">{reviewError}</p>
                  )}
                  {reviewSuccess && (
                    <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F766E]">
                      <Check className="w-3.5 h-3.5" />
                      Review published to storefront.
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submittingReview}
                    className="w-full py-2.5 px-4 text-sm font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {submittingReview ? 'Publishing Review...' : 'Publish Review'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
