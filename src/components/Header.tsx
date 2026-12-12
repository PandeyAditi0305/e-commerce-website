import React from 'react';
import { ShoppingBag } from 'lucide-react';

interface HeaderProps {
  cartCount: number;
  onOpenCart: () => void;
  onOpenOrders: () => void;
}

export const Header: React.FC<HeaderProps> = ({ cartCount, onOpenCart, onOpenOrders }) => {
  return (
    <header className="sticky top-0 z-30 bg-[#F5F6F8]/95 backdrop-blur-sm border-b border-slate-200/90">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="#top"
          className="font-display text-lg font-semibold tracking-tight text-[#111318] whitespace-nowrap shrink-0"
        >
          Klangwerk Acoustics
        </a>

        {/* Zone 2: 4 concise single-line text links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
          <a
            href="#headphones"
            className="hover:text-[#111318] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Headphones
          </a>
          <a
            href="#reviews"
            className="hover:text-[#111318] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Reviews
          </a>
          <a
            href="#engineering"
            className="hover:text-[#111318] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Engineering
          </a>
          <button
            type="button"
            onClick={onOpenOrders}
            className="hover:text-[#111318] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Orders
          </button>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#111318] rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
          >
            <ShoppingBag className="w-4 h-4" strokeWidth={1.75} />
            <span>Bag ({cartCount})</span>
          </button>
        </div>
      </div>
    </header>
  );
};
