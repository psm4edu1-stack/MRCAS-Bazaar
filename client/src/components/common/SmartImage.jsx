import { useState } from 'react';
import { Sparkles } from 'lucide-react';

export default function SmartImage({ src, thumbnail, alt, className = '', fallbackLabel = 'MRCAS Craft' }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-sand text-midnight ${className}`}
      >
        <Sparkles className="h-7 w-7 opacity-60 mb-1.5" />
        <span className="text-[11px] font-medium tracking-wide opacity-75 px-2 text-center">
          {fallbackLabel}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      srcSet={thumbnail ? thumbnail+' 1x, '+src+' 2x' : undefined}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
