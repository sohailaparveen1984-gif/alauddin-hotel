import React, { useState } from 'react';
import { Utensils } from 'lucide-react';

interface DishImageProps {
  src?: string;
  alt: string;
  className?: string;
  aspectClass?: string;
  priority?: boolean;
}

export const DishImage: React.FC<DishImageProps> = ({
  src,
  alt,
  className = '',
  aspectClass = 'aspect-[4/3]',
  priority = false,
}) => {
  const [failed, setFailed] = useState(false);
  const validSrc = src && src.trim().length > 0 && !failed;

  const objectPositionClass =
    src?.includes('image_10b450ca') ? 'object-[50%_58%]' : 'object-center';

  return (
    <div
      className={`relative overflow-hidden bg-[#F6EEDC] ${aspectClass} ${className}`}
    >
      {validSrc ? (
        <img
          src={src}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={priority ? 'high' : 'auto'}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={`w-full h-full object-cover ${objectPositionClass} transition-transform duration-500 ease-out group-hover:scale-[1.03]`}
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#F6EEDC] to-[#EFE2C6] text-[#641D26]/75">
          <Utensils className="w-7 h-7 mb-2 text-[#B39455]" />
          <span className="font-serif italic text-base text-[#291B17]/80 line-clamp-2">
            {alt}
          </span>
        </div>
      )}
    </div>
  );
};
