import { useState } from 'react';

interface BrandLogoProps {
  sizeClass?: string;
  className?: string;
  alt?: string;
}

const FALLBACK_LOGO_SRC = '/assets/aistudio/Neon_Orbit_AI_Mascot_Logo_80b66aeb.png';

export function BrandLogo({
  sizeClass = 'w-9 h-9 sm:w-10 sm:h-10',
  className = '',
  alt = 'BizPilot AI Logo',
}: BrandLogoProps) {
  const [src, setSrc] = useState('/logo.png');
  const [failedAll, setFailedAll] = useState(false);

  const handleError = () => {
    if (src === '/logo.png') {
      setSrc(FALLBACK_LOGO_SRC);
    } else {
      setFailedAll(true);
    }
  };

  if (failedAll) {
    return (
      <span
        aria-label={alt}
        className={`${sizeClass} rounded-xl bg-[#040b18] border border-emerald-500/40 shadow-[0_0_16px_rgba(16,185,129,0.35)] inline-flex items-center justify-center shrink-0 ${className}`}
      >
        <svg
          viewBox="0 0 36 36"
          className="w-6 h-6"
          fill="none"
          aria-hidden="true"
        >
          <ellipse
            cx="18"
            cy="19"
            rx="15"
            ry="6.5"
            transform="rotate(-18 18 19)"
            stroke="#34d399"
            strokeWidth="2.2"
          />
          <rect
            x="9.5"
            y="10.5"
            width="17"
            height="13.5"
            rx="6.75"
            fill="#06221b"
            stroke="#a7f3d0"
            strokeWidth="2"
          />
          <path
            d="M13 17.5c.8-1.5 2.4-1.5 3.2 0M19.8 17.5c.8-1.5 2.4-1.5 3.2 0"
            stroke="#6ee7b7"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      width={40}
      height={40}
      decoding="async"
      onError={handleError}
      className={`${sizeClass} rounded-xl object-contain bg-[#040b18] border border-emerald-500/35 shadow-[0_0_16px_rgba(16,185,129,0.32)] shrink-0 ${className}`}
    />
  );
}
