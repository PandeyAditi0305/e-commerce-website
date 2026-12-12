import React, { useState } from 'react';
import { Headphones } from 'lucide-react';

interface ProductImageProps {
  src: string;
  alt: string;
  title: string;
  className?: string;
}

export const ProductImage: React.FC<ProductImageProps> = ({ src, alt, title, className = '' }) => {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`w-full h-full bg-gradient-to-br from-[#EAECEF] via-[#E2E5EA] to-[#D6DBE2] flex flex-col items-center justify-center p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Headphones className="w-10 h-10 text-slate-500 mb-3" strokeWidth={1.5} />
        <span className="text-xs font-medium text-slate-600">{title}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`w-full h-full object-cover ${className}`}
    />
  );
};
