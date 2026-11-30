export function ServerStack3D({ className = '' }: { className?: string }) {
  return (
    <div className={`relative select-none pointer-events-none ${className}`} aria-hidden="true">
      {/* Ambient radial glow */}
      <div className="absolute inset-0 rounded-full bg-radial from-[#8B5CF6]/30 via-[#EC4899]/10 to-transparent blur-2xl" />
      <svg
        viewBox="0 0 320 260"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative w-full h-full drop-shadow-[0_18px_40px_rgba(139,92,246,0.35)]"
      >
        <defs>
          <linearGradient id="ringGrad" x1="24" y1="180" x2="296" y2="110" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#EC4899" />
            <stop offset="50%" stopColor="#8B5CF6" />
            <stop offset="100%" stopColor="#FBBF24" />
          </linearGradient>
          <linearGradient id="topFace" x1="95" y1="36" x2="225" y2="110" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#2B1F4E" />
            <stop offset="100%" stopColor="#16112B" />
          </linearGradient>
          <linearGradient id="leftFace" x1="88" y1="80" x2="160" y2="210" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1D1638" />
            <stop offset="100%" stopColor="#0E0B1E" />
          </linearGradient>
          <linearGradient id="rightFace" x1="160" y1="80" x2="232" y2="210" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#16122E" />
            <stop offset="100%" stopColor="#0A0817" />
          </linearGradient>
          <linearGradient id="kGlow" x1="142" y1="54" x2="180" y2="90" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#EC4899" />
            <stop offset="100%" stopColor="#FBBF24" />
          </linearGradient>
        </defs>

        {/* Sweeping orbital ring behind */}
        <ellipse
          cx="160"
          cy="158"
          rx="126"
          ry="42"
          transform="rotate(-12 160 158)"
          stroke="url(#ringGrad)"
          strokeWidth="2.5"
          strokeOpacity="0.65"
        />
        <ellipse
          cx="160"
          cy="170"
          rx="98"
          ry="30"
          transform="rotate(8 160 170)"
          stroke="#38BDF8"
          strokeWidth="1.2"
          strokeOpacity="0.35"
          strokeDasharray="4 5"
        />

        {/* Floating mini cubes */}
        <g opacity="0.9">
          <path d="M46 136L60 128L74 136L60 144L46 136Z" fill="#7C3AED" />
          <path d="M46 136L60 144V160L46 152V136Z" fill="#4C1D95" />
          <path d="M74 136L60 144V160L74 152V136Z" fill="#EC4899" fillOpacity="0.7" />
        </g>
        <g opacity="0.85">
          <path d="M250 104L262 97L274 104L262 111L250 104Z" fill="#EC4899" />
          <path d="M250 104L262 111V124L250 117V104Z" fill="#6D28D9" />
          <path d="M274 104L262 111V124L274 117V104Z" fill="#3B82F6" fillOpacity="0.65" />
        </g>

        {/* Bottom 3 stacked isometric server blades */}
        {[156, 128, 100].map((yOffset, idx) => (
          <g key={yOffset}>
            <path
              d={`M160 ${yOffset - 26}L228 ${yOffset}L160 ${yOffset + 26}L92 ${yOffset}L160 ${yOffset - 26}Z`}
              fill="url(#topFace)"
              stroke="#6D28D9"
              strokeOpacity="0.45"
            />
            <path
              d={`M92 ${yOffset}L160 ${yOffset + 26}V${yOffset + 46}L92 ${yOffset + 20}V${yOffset}Z`}
              fill="url(#leftFace)"
              stroke="#4C1D95"
              strokeOpacity="0.55"
            />
            <path
              d={`M228 ${yOffset}L160 ${yOffset + 26}V${yOffset + 46}L228 ${yOffset + 20}V${yOffset}Z`}
              fill="url(#rightFace)"
              stroke="#4C1D95"
              strokeOpacity="0.55"
            />
            {/* Glowing telemetry dots */}
            <circle cx="106" cy={yOffset + 15} r="2.2" fill={idx === 1 ? '#FBBF24' : '#38BDF8'} />
            <circle cx="114" cy={yOffset + 18} r="2.2" fill="#EC4899" />
            <line
              x1="176"
              y1={yOffset + 27}
              x2="214"
              y2={yOffset + 12}
              stroke="#8B5CF6"
              strokeOpacity="0.6"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </g>
        ))}

        {/* Top primary Klyra module */}
        <path
          d="M160 36L228 66L160 96L92 66L160 36Z"
          fill="url(#topFace)"
          stroke="#EC4899"
          strokeOpacity="0.65"
          strokeWidth="1.2"
        />
        <path
          d="M92 66L160 96V116L92 86V66Z"
          fill="url(#leftFace)"
          stroke="#8B5CF6"
          strokeOpacity="0.6"
        />
        <path
          d="M228 66L160 96V116L228 86V66Z"
          fill="url(#rightFace)"
          stroke="#8B5CF6"
          strokeOpacity="0.6"
        />
        {/* Glowing K emblem on top plate */}
        <path
          d="M148 56V78M148 68L170 57M154 65L172 76"
          stroke="url(#kGlow)"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Sparkle nodes */}
        <circle cx="242" cy="64" r="2.5" fill="#FBBF24" />
        <circle cx="72" cy="96" r="2" fill="#EC4899" />
        <circle cx="258" cy="176" r="2" fill="#38BDF8" />
      </svg>
    </div>
  );
}

export function CyberGlobeVisual({ className = '' }: { className?: string }) {
  return (
    <div className={`relative select-none pointer-events-none ${className}`} aria-hidden="true">
      <div className="absolute inset-0 rounded-full bg-radial from-[#8B5CF6]/25 via-[#EC4899]/10 to-transparent blur-2xl" />
      <svg viewBox="0 0 260 220" fill="none" xmlns="http://www.w3.org/2000/svg" className="relative w-full h-full">
        <defs>
          <radialGradient id="globeCore" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.4" />
            <stop offset="65%" stopColor="#4C1D95" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#080710" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="orbitStroke" x1="15" y1="150" x2="245" y2="75" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#EC4899" />
            <stop offset="50%" stopColor="#8B5CF6" />
            <stop offset="100%" stopColor="#FBBF24" />
          </linearGradient>
        </defs>
        <circle cx="130" cy="115" r="82" fill="url(#globeCore)" stroke="#8B5CF6" strokeOpacity="0.45" strokeWidth="1.2" />
        {/* Latitude rings */}
        <ellipse cx="130" cy="115" rx="82" ry="26" stroke="#A855F7" strokeOpacity="0.35" strokeDasharray="3 4" />
        <ellipse cx="130" cy="86" rx="70" ry="18" stroke="#EC4899" strokeOpacity="0.3" />
        <ellipse cx="130" cy="144" rx="70" ry="18" stroke="#38BDF8" strokeOpacity="0.3" />
        {/* Longitude arcs */}
        <ellipse cx="130" cy="115" rx="34" ry="82" stroke="#8B5CF6" strokeOpacity="0.35" />
        <ellipse cx="130" cy="115" rx="60" ry="82" stroke="#EC4899" strokeOpacity="0.25" strokeDasharray="2 4" />
        {/* Sweeping orbital ribbon */}
        <ellipse
          cx="130"
          cy="115"
          rx="114"
          ry="34"
          transform="rotate(-18 130 115)"
          stroke="url(#orbitStroke)"
          strokeWidth="2"
          strokeOpacity="0.75"
        />
        {/* Active network nodes */}
        <circle cx="94" cy="78" r="3" fill="#FBBF24" />
        <circle cx="166" cy="96" r="3" fill="#EC4899" />
        <circle cx="118" cy="142" r="2.5" fill="#38BDF8" />
        <circle cx="180" cy="136" r="2.5" fill="#34D399" />
        <circle cx="42" cy="144" r="3" fill="#EC4899" />
        <circle cx="218" cy="84" r="3" fill="#FBBF24" />
      </svg>
    </div>
  );
}

export function HoloCube3D({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`select-none ${className}`}
    >
      <defs>
        <linearGradient id="cubeTop" x1="14" y1="10" x2="50" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#EC4899" />
          <stop offset="100%" stopColor="#8B5CF6" />
        </linearGradient>
        <linearGradient id="cubeLeft" x1="12" y1="20" x2="32" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7C3AED" />
          <stop offset="100%" stopColor="#31105E" />
        </linearGradient>
        <linearGradient id="cubeRight" x1="32" y1="20" x2="52" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A855F7" />
          <stop offset="100%" stopColor="#1E103C" />
        </linearGradient>
      </defs>
      <path d="M32 10L52 21L32 32L12 21L32 10Z" fill="url(#cubeTop)" stroke="#F9A8D4" strokeOpacity="0.6" />
      <path d="M12 21L32 32V54L12 43V21Z" fill="url(#cubeLeft)" stroke="#A78BFA" strokeOpacity="0.45" />
      <path d="M52 21L32 32V54L52 43V21Z" fill="url(#cubeRight)" stroke="#C084FC" strokeOpacity="0.45" />
    </svg>
  );
}
