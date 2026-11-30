'use client';

import Image from 'next/image';
import { useState } from 'react';

interface MenuItemImageProps {
  imageUrl?: string | null;
  name: string;
  className: string;
}

export function MenuItemImage({ imageUrl, name, className }: MenuItemImageProps) {
  const [failed, setFailed] = useState(false);

  if (!imageUrl || failed) {
    return (
      <div
        className={`${className} flex items-center justify-center bg-surface-2`}
        aria-hidden="true"
      >
        <span className="font-h1 text-h1 text-subtle">{name.charAt(0).toUpperCase()}</span>
      </div>
    );
  }

  return (
    <Image
      src={imageUrl}
      alt=""
      width={220}
      height={160}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`${className} block object-cover`}
    />
  );
}
