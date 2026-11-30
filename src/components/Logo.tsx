interface LogoProps {
  size?: number;
  className?: string;
}

export function KlyraLogo({ size = 28, className = '' }: LogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Klyra mark"
      className={`shrink-0 select-none ${className}`}
    >
      <defs>
        <linearGradient id="klyraStem" x1="10" y1="8" x2="26" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#EC4899" />
          <stop offset="55%" stopColor="#A855F7" />
          <stop offset="100%" stopColor="#6366F1" />
        </linearGradient>
        <linearGradient id="klyraArmTop" x1="22" y1="34" x2="56" y2="8" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#8B5CF6" />
          <stop offset="60%" stopColor="#6366F1" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
        <linearGradient id="klyraArmBot" x1="24" y1="28" x2="56" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#EC4899" />
          <stop offset="55%" stopColor="#A855F7" />
          <stop offset="100%" stopColor="#7C3AED" />
        </linearGradient>
      </defs>
      {/* Left vertical rounded bar */}
      <rect x="11" y="9" width="13" height="46" rx="4" fill="url(#klyraStem)" />
      {/* Upper diagonal arm */}
      <path d="M24 31L44 9H56L33 34L24 31Z" fill="url(#klyraArmTop)" />
      {/* Lower diagonal arm */}
      <path d="M25 27L56 55H43L23 36L25 27Z" fill="url(#klyraArmBot)" />
    </svg>
  );
}
