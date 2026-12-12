import React, { useMemo, useState } from 'react';
import { Star, ThumbsUp } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { HeadphoneProduct, ProductReview } from '../types/store';
import { formatReviewDate } from '../utils/format';

interface ReviewsSectionProps {
  products: HeadphoneProduct[];
  reviews: ProductReview[];
  user: User | null;
  onOpenProductReviews: (product: HeadphoneProduct) => void;
  onMarkHelpful: (reviewId: string) => Promise<void>;
}

export const ReviewsSection: React.FC<ReviewsSectionProps> = ({
  products,
  reviews,
  user,
  onOpenProductReviews,
  onMarkHelpful,
}) => {
  const [selectedModelId, setSelectedModelId] = useState<string>('all');
  const [helpfulIds, setHelpfulIds] = useState<Set<string>>(new Set());

  const productNameMap = useMemo(() => {
    const map = new Map<string, HeadphoneProduct>();
    products.forEach((p) => map.set(p.id, p));
    return map;
  }, [products]);

  const filteredReviews = useMemo(() => {
    if (selectedModelId === 'all') return reviews;
    return reviews.filter((r) => r.productId === selectedModelId);
  }, [reviews, selectedModelId]);

  const aggregateStats = useMemo(() => {
    const totalCount = products.reduce((sum, p) => sum + p.ratingCount, 0);
    const totalSum = products.reduce((sum, p) => sum + p.ratingSum, 0);
    const average = totalCount > 0 ? (totalSum / totalCount).toFixed(2) : '5.00';
    return { totalCount, average };
  }, [products]);

  const handleHelpful = async (rev: ProductReview) => {
    if (rev.isSeedEditorial || !user || helpfulIds.has(rev.id)) return;
    setHelpfulIds((prev) => new Set(prev).add(rev.id));
    try {
      await onMarkHelpful(rev.id);
    } catch {
      // ignore duplicate
    }
  };

  return (
    <section id="reviews" className="border-t border-slate-200 bg-white">
      <div className="max-w-7xl mx-auto px-6 py-16">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div>
            <p className="text-xs font-medium text-slate-500 mb-2">
              Listener Feedback · {aggregateStats.totalCount} total studio ratings
            </p>
            <h2
              className="font-display text-2xl sm:text-3xl font-semibold text-[#111318]"
              style={{ textWrap: 'balance' }}
            >
              Verified Listener Reviews
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2 text-sm text-[#111318] tabular-nums">
              <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
              <span className="font-mono font-medium">{aggregateStats.average}</span>
              <span className="text-slate-500">across all models</span>
            </div>

            <button
              type="button"
              onClick={() => {
                const target =
                  (selectedModelId !== 'all' ? productNameMap.get(selectedModelId) : undefined) ??
                  products[0];
                if (target) onOpenProductReviews(target);
              }}
              className="px-4 py-2 text-xs font-medium text-white bg-[#111318] rounded-lg hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Write a Review
            </button>
          </div>
        </div>

        {/* Model filter tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-8">
          <button
            type="button"
            onClick={() => setSelectedModelId('all')}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedModelId === 'all'
                ? 'bg-[#111318] text-white'
                : 'bg-[#F5F6F8] text-slate-600 hover:text-[#111318]'
            }`}
          >
            All Models
          </button>
          {products.map((product) => (
            <button
              key={product.id}
              type="button"
              onClick={() => setSelectedModelId(product.id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedModelId === product.id
                  ? 'bg-[#111318] text-white'
                  : 'bg-[#F5F6F8] text-slate-600 hover:text-[#111318]'
              }`}
            >
              {product.name.replace('Klangwerk ', '')}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredReviews.slice(0, 6).map((rev) => {
            const product = productNameMap.get(rev.productId);
            return (
              <article
                key={rev.id}
                className="bg-[#F5F6F8] border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-0.5">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`w-3.5 h-3.5 ${
                            i < rev.rating ? 'fill-amber-500 text-amber-500' : 'text-slate-300'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {formatReviewDate(rev.createdAt)}
                    </span>
                  </div>

                  <h3 className="text-sm font-semibold text-[#111318] mb-2">{rev.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{rev.body}</p>
                </div>

                <div className="pt-4 border-t border-slate-200/80 space-y-2">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                    <span className="font-medium text-[#111318]">{rev.authorName}</span>
                    {rev.verifiedPurchase && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#0F766E] font-medium">Verified Buyer</span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <button
                      type="button"
                      onClick={() => product && onOpenProductReviews(product)}
                      className="hover:text-[#1D4ED8] hover:underline truncate cursor-pointer text-left"
                    >
                      {product ? product.name : rev.productId} · {rev.finishPurchased}
                    </button>

                    {!rev.isSeedEditorial && (
                      <button
                        type="button"
                        disabled={!user || helpfulIds.has(rev.id)}
                        onClick={() => handleHelpful(rev)}
                        className="inline-flex items-center gap-1 text-slate-600 hover:text-[#111318] disabled:opacity-50 shrink-0 cursor-pointer tabular-nums"
                      >
                        <ThumbsUp className="w-3 h-3" />
                        <span>{rev.helpfulCount}</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
