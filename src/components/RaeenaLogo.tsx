import React, { useState } from 'react';

interface RaeenaLogoProps {
  size?: number;
  className?: string;
}

export const RaeenaLogo: React.FC<RaeenaLogoProps> = ({ size = 44, className = '' }) => {
  const [imgError, setImgError] = useState(false);

  if (imgError) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`rounded-2xl bg-blue-950 text-amber-400 flex items-center justify-center font-extrabold text-sm select-none ${className}`}
        aria-label="شعار راعِينا"
      >
        راعِينا
      </div>
    );
  }

  return (
    <img
      src="/pwa-192x192.png?v=3"
      alt="شعار راعِينا | Ra'eena"
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      className={`object-cover select-none ${className}`}
      style={{ width: size, height: size }}
    />
  );
};
