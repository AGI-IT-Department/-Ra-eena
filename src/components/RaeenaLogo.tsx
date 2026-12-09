import React from 'react';

interface RaeenaLogoProps {
  size?: number;
  className?: string;
}

export const RaeenaLogo: React.FC<RaeenaLogoProps> = ({ size = 44, className = '' }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="شعار راعِينا"
    >
      <defs>
        <linearGradient id="raeenaBg" x1="0" y1="0" x2="512" y2="512" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1E3A8A" />
          <stop offset="100%" stopColor="#172554" />
        </linearGradient>
        <linearGradient id="raeenaGold" x1="128" y1="88" x2="392" y2="424" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FBBF24" />
          <stop offset="55%" stopColor="#D97706" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
      </defs>

      <rect width="512" height="512" rx="124" fill="url(#raeenaBg)" />
      <circle cx="256" cy="256" r="196" stroke="#FFFFFF" strokeOpacity="0.12" strokeWidth="5" />

      {/* Heart & Cross Motif */}
      <path
        d="M274 282C274 282 206 244 206 196C206 172 224 156 246 156C259 156 269 163 274 172C279 163 289 156 302 156C324 156 342 172 342 196C342 244 274 282 274 282Z"
        fill="#FFFFFF"
        fillOpacity="0.14"
        stroke="#FDE68A"
        strokeWidth="10"
        strokeLinejoin="round"
      />
      <path
        d="M274 186V246M252 208H296"
        stroke="#FFFFFF"
        strokeWidth="13"
        strokeLinecap="round"
      />

      {/* Shepherd's Crook */}
      <path
        d="M174 410V176C174 118 220 82 274 82C326 82 362 114 362 156C362 184 342 204 316 204"
        stroke="url(#raeenaGold)"
        strokeWidth="26"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M214 378H332"
        stroke="#FDE68A"
        strokeOpacity="0.35"
        strokeWidth="10"
        strokeLinecap="round"
      />
    </svg>
  );
};
