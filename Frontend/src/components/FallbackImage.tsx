import { useState } from 'react';
import { PawPrint } from 'lucide-react';

interface FallbackImageProps {
  src: string;
  alt: string;
  className?: string;
  label?: string;
}

export function FallbackImage({ src, alt, className = '', label }: FallbackImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#1A1C1A] text-white/55 p-4 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <PawPrint className="w-6 h-6 mb-1.5 text-[#F5AD28]/60" strokeWidth={1.5} />
        <span className="text-xs font-medium text-white/80 truncate max-w-full">
          {label ?? alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
