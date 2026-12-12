import React from 'react';
import { ArrowRight } from 'lucide-react';
import type { HeadphoneProduct } from '../types/store';
import { formatCents, getAverageRating } from '../utils/format';
import { ProductImage } from './ProductImage';

interface HeroProps {
  flagship: HeadphoneProduct;
  onInspectFlagship: (product: HeadphoneProduct) => void;
  onQuickAddFlagship: (product: HeadphoneProduct) => void;
}

export const Hero: React.FC<HeroProps> = ({
  flagship,
  onInspectFlagship,
  onQuickAddFlagship,
}) => {
  const avg = getAverageRating(flagship.ratingSum, flagship.ratingCount);
  const stockLabel =
    flagship.stockCount === 0
      ? 'Out of Stock'
      : flagship.stockCount <= flagship.lowStockThreshold
        ? `Low Stock — ${flagship.stockCount} left`
        : `In Stock — ${flagship.stockCount} ready to ship`;

  return (
    <section id="top" className="border-b border-slate-200 bg-white">
      <div className="max-w-7xl mx-auto px-6 py-10 lg:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-between py-2">
            <div>
              <p className="text-xs font-medium text-slate-500 tracking-wide mb-4">
                Flagship Studio Series · {flagship.sku}
              </p>
              <h1
                className="font-display text-4xl sm:text-5xl font-semibold tracking-tight text-[#111318] leading-[1.08] mb-5"
                style={{ textWrap: 'balance' }}
              >
                Studio Reference, Uncolored.
              </h1>
              <p className="text-base text-slate-600 leading-relaxed max-w-md mb-8">
                {flagship.tagline} Machined from solid billet aluminum and acoustically matched within 0.5 dB per pair.
              </p>
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-4 mb-6">
                <button
                  type="button"
                  onClick={() => onInspectFlagship(flagship)}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Explore Reference R1</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={flagship.stockCount === 0}
                  onClick={() => onQuickAddFlagship(flagship)}
                  className="px-5 py-3 text-sm font-medium text-[#111318] bg-[#F5F6F8] border border-slate-200 rounded-lg hover:bg-slate-200/70 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
                >
                  {flagship.stockCount === 0 ? 'Sold Out' : `Add to Bag · ${formatCents(flagship.priceCents)}`}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 tabular-nums">
                <span
                  className={
                    flagship.stockCount === 0
                      ? 'font-medium text-[#B91C1C]'
                      : flagship.stockCount <= flagship.lowStockThreshold
                        ? 'font-medium text-[#B45309]'
                        : 'font-medium text-[#0F766E]'
                  }
                >
                  {stockLabel}
                </span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span>
                  Rated {avg} / 5.0 ({flagship.ratingCount} listener reviews)
                </span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="w-full aspect-[16/9] lg:aspect-auto lg:h-full min-h-[300px] lg:min-h-[420px] rounded-xl overflow-hidden bg-[#EAECEF] border border-slate-200">
              <ProductImage
                src={flagship.imageUrl}
                alt={`${flagship.name} studio planar magnetic headphones`}
                title={flagship.name}
              />
            </div>
          </div>
        </div>

        {/* Full-width 4-column acoustic spec & service strip below hero split */}
        <div className="mt-10 pt-8 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <p className="text-xs text-slate-500 mb-1">Transducer Architecture</p>
            <p className="text-sm font-semibold text-[#111318] tabular-nums">{flagship.driverType}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500 mb-1">Inventory Tracking</p>
            <p className="text-sm font-semibold text-[#111318]">Live Warehouse Stock Sync</p>
          </div>
          <div>
            <p className="text-xs text-slate-500 mb-1">Home Audition</p>
            <p className="text-sm font-semibold text-[#111318]">45-Day Studio Trial</p>
          </div>
          <div>
            <p className="text-xs text-slate-500 mb-1">Checkout Security</p>
            <p className="text-sm font-semibold text-[#111318]">Tokenized TLS Order Flow</p>
          </div>
        </div>
      </div>
    </section>
  );
};
