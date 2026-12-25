import { useEffect, useState } from 'react';
import { Download, Image as ImageIcon, Lock, Pencil, ShoppingBag } from 'lucide-react';
import type { Product } from '../types';

interface ProductCardProps {
  product: Product;
  onViewDetails: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onQuickDownload?: (product: Product) => void;
  onEditTemplate?: (product: Product) => void;
}

export function ProductCard({
  product,
  onViewDetails,
  onAddToCart,
  onQuickDownload,
  onEditTemplate,
}: ProductCardProps) {
  const [imgError, setImgError] = useState(false);
  useEffect(() => {
    setImgError(false);
  }, [product.imagePath]);
  const canDownload = Boolean(product.isFree || product.isUnlocked);

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md">
      <div
        onClick={() => onViewDetails(product)}
        className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100 cursor-pointer"
      >
        <span
          className={`absolute left-3 top-3 z-10 rounded-md px-2.5 py-1 text-[11px] font-bold tracking-wide shadow-sm ${
            product.isFree
              ? 'bg-emerald-600 text-white'
              : product.isUnlocked
              ? 'bg-blue-700 text-white'
              : 'bg-slate-900/90 text-white'
          }`}
        >
          {product.isFree ? 'FREE' : product.isUnlocked ? 'UNLOCKED' : 'PREMIUM'}
        </span>

        {!imgError ? (
          <img
            src={product.imagePath}
            alt={product.name}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-slate-100 px-4 text-center text-slate-500">
            <ImageIcon className="mb-2 h-8 w-8 text-slate-400" />
            <span className="text-xs font-medium">{product.name}</span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="mb-1.5 flex items-center gap-2 text-xs text-slate-500">
          <span className="truncate">{product.categoryName}</span>
          <span aria-hidden="true">&middot;</span>
          <span className="truncate">{product.fileFormat}</span>
        </div>

        <h3
          onClick={() => onViewDetails(product)}
          className="mb-3 text-base font-semibold leading-snug text-slate-900 cursor-pointer hover:text-blue-700"
        >
          {product.name}
        </h3>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
          {product.isFree ? (
            <span className="font-mono text-sm font-bold text-emerald-700">Free</span>
          ) : (
            <span className="font-mono text-sm font-bold tabular-nums text-slate-900">
              ${product.price.toFixed(2)}
            </span>
          )}

          <div className="flex items-center gap-1.5">
            {canDownload ? (
              <button
                type="button"
                onClick={() => (onQuickDownload ? onQuickDownload(product) : onViewDetails(product))}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Download
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onAddToCart(product)}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                Buy
              </button>
            )}
            {onEditTemplate && (
              <button
                type="button"
                onClick={() => onEditTemplate(product)}
                title="Add your brand name & customize"
                className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-800 transition-colors hover:bg-blue-100 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Pencil className="h-3 w-3" />
                Edit
              </button>
            )}
            <button
              type="button"
              onClick={() => onViewDetails(product)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {!canDownload && <Lock className="h-3 w-3 opacity-70" />}
              Preview
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
