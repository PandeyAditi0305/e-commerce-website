import React from 'react';
import { Star } from 'lucide-react';
import { CATEGORY_LABELS } from '../data/catalog';
import type { HeadphoneProduct } from '../types/store';
import { formatCents, getAverageRating } from '../utils/format';
import { ProductImage } from './ProductImage';

interface ProductCardProps {
  product: HeadphoneProduct;
  onSelect: (product: HeadphoneProduct) => void;
  onAddToCart: (product: HeadphoneProduct, finish: string) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onSelect,
  onAddToCart,
}) => {
  const avg = getAverageRating(product.ratingSum, product.ratingCount);
  const isOut = product.stockCount === 0;
  const isLow = product.stockCount > 0 && product.stockCount <= product.lowStockThreshold;

  const stockText = isOut
    ? 'Out of Stock'
    : isLow
      ? `Low Stock — ${product.stockCount} left`
      : `In Stock — ${product.stockCount} left`;

  return (
    <article className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <button
        type="button"
        onClick={() => onSelect(product)}
        className="w-full aspect-[4/3] bg-[#EAECEF] overflow-hidden text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1D4ED8]"
      >
        <ProductImage
          src={product.imageUrl}
          alt={product.name}
          title={product.name}
          className="transition-transform duration-300 group-hover:scale-[1.02]"
        />
      </button>

      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div>
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-2">
            <span className="truncate">
              {CATEGORY_LABELS[product.category]} · {product.impedanceOhms} Ω
            </span>
            <span
              className={`shrink-0 font-medium tabular-nums ${
                isOut ? 'text-[#B91C1C]' : isLow ? 'text-[#B45309]' : 'text-[#0F766E]'
              }`}
            >
              {stockText}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onSelect(product)}
            className="text-left w-full cursor-pointer"
          >
            <h3 className="text-base font-semibold text-[#111318] group-hover:text-[#1D4ED8] transition-colors">
              {product.name}
            </h3>
          </button>

          <p className="text-sm text-slate-600 mt-1.5 line-clamp-2 leading-relaxed">
            {product.tagline}
          </p>
        </div>

        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
          <div>
            <p className="font-mono text-base font-medium text-[#111318] tabular-nums">
              {formatCents(product.priceCents)}
            </p>
            <div className="flex items-center gap-1 text-xs text-slate-500 mt-0.5 tabular-nums">
              <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
              <span className="font-medium text-slate-700">{avg}</span>
              <span>({product.ratingCount})</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onSelect(product)}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-[#F5F6F8] rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Details
            </button>
            <button
              type="button"
              disabled={isOut}
              onClick={() => onAddToCart(product, product.finishes[0] ?? 'Standard')}
              className="px-3.5 py-2 text-xs font-medium text-white bg-[#111318] rounded-lg hover:bg-[#1D4ED8] disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isOut ? 'Sold Out' : 'Add to Bag'}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};
