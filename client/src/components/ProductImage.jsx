import { useEffect, useState } from 'react';
import { getProductIconMeta } from '../utils/categoryIcons';

/**
 * Renders a crisp product photo with lazy loading, hover zoom, and an automatic
 * fallback to the category-matched Lucide icon tile if missing or broken.
 */
export default function ProductImage({
  src,
  alt = 'Product',
  category = '',
  className = 'h-44 w-full rounded-xl',
  iconClassName = 'h-10 w-10',
}) {
  const [failed, setFailed] = useState(false);

  // Reset error state when src changes (e.g. typing a new URL in the live preview)
  useEffect(() => {
    setFailed(false);
  }, [src]);

  const trimmedSrc = typeof src === 'string' ? src.trim() : '';
  const showImage = Boolean(trimmedSrc) && !failed;
  const { icon: FallbackIcon, boxClass } = getProductIconMeta(category);

  return (
    <div
      className={`relative overflow-hidden bg-slate-50 ${className} ${
        showImage ? '' : `flex items-center justify-center ${boxClass}`
      }`}
    >
      {showImage ? (
        <img
          src={trimmedSrc}
          alt={alt}
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      ) : (
        <FallbackIcon className={iconClassName} strokeWidth={1.75} />
      )}
    </div>
  );
}
