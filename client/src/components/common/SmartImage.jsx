import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';

export default function SmartImage({
  src,
  thumbnail,
  alt,
  className = '',
  fallbackLabel = 'MRCAS Craft',
  loading = 'lazy',
  decoding = 'async',
  fetchPriority,
  srcSet,
  sizes,
  width,
  height,
}) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setFailed(false);
    setLoaded(false);
  }, [src, thumbnail, srcSet]);

  if (!src && !thumbnail || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-ivory text-midnight ${className}`}
      >
        <Sparkles className="h-7 w-7 opacity-60 mb-1.5" />
        <span className="text-[11px] font-medium tracking-wide opacity-75 px-2 text-center">
          {fallbackLabel}
        </span>
      </div>
    );
  }

  const effectiveSrc = thumbnail || src;
  const computedSrcSet = srcSet || (thumbnail && src && thumbnail !== src
    ? `${thumbnail} 600w, ${src} 1200w`
    : undefined);

  return (
    <img
      src={effectiveSrc}
      srcSet={computedSrcSet}
      sizes={computedSrcSet ? (sizes || '(max-width: 720px) 50vw, 340px') : undefined}
      alt={alt}
      width={width}
      height={height}
      loading={loading}
      decoding={decoding}
      {...(fetchPriority ? { fetchpriority: fetchPriority } : {})}
      onLoad={() => setLoaded(true)}
      onError={() => setFailed(true)}
      className={`${className} smart-img${loaded || loading === 'eager' ? ' is-loaded' : ''}`}
    />
  );
}
