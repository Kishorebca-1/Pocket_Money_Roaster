export function PiggyFallback({ className = '' }: { className?: string }): JSX.Element {
  return (
    <svg
      viewBox="0 0 520 440"
      className={`h-full w-full ${className}`}
      role="img"
      aria-label="A pink piggy bank with golden coins floating around it"
    >
      <defs>
        <radialGradient id="pf-bg" cx="50%" cy="45%" r="65%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="60%" stopColor="#eef2ff" />
          <stop offset="100%" stopColor="#dfe7ff" />
        </radialGradient>
        <radialGradient id="pf-pig" cx="38%" cy="30%" r="80%">
          <stop offset="0%" stopColor="#ffd0da" />
          <stop offset="55%" stopColor="#ffb3c4" />
          <stop offset="100%" stopColor="#f38fa8" />
        </radialGradient>
        <linearGradient id="pf-coin" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffe58a" />
          <stop offset="100%" stopColor="#f2a81b" />
        </linearGradient>
        <linearGradient id="pf-shine" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>

      <rect width="520" height="440" rx="36" fill="url(#pf-bg)" />
      <circle cx="438" cy="82" r="70" fill="#c6d3ff" opacity="0.45" />
      <circle cx="70" cy="358" r="58" fill="#ffe88a" opacity="0.38" />
      <circle cx="452" cy="340" r="34" fill="#7d93fa" opacity="0.18" />

      {/* Ground shadow */}
      <ellipse cx="260" cy="392" rx="168" ry="22" fill="#0b1a3d" opacity="0.12" />

      {/* Piggy bank */}
      <g>
        {/* legs */}
        <rect x="150" y="330" width="52" height="58" rx="24" fill="#f795ad" />
        <rect x="212" y="340" width="52" height="50" rx="24" fill="#f38fa8" />
        <rect x="318" y="330" width="52" height="58" rx="24" fill="#f795ad" />
        <rect x="262" y="340" width="52" height="50" rx="24" fill="#f38fa8" />

        {/* tail */}
        <path d="M112 250c-26-8-34 18-16 28s26-20 6-28" fill="none" stroke="#f795ad" strokeWidth="13" strokeLinecap="round" />

        {/* ears */}
        <path d="M172 158 186 96 226 138Z" fill="#ff9fb2" stroke="#f38fa8" strokeWidth="4" strokeLinejoin="round" />
        <path d="M348 158 334 96 294 138Z" fill="#ff9fb2" stroke="#f38fa8" strokeWidth="4" strokeLinejoin="round" />

        {/* body */}
        <ellipse cx="258" cy="246" rx="158" ry="122" fill="url(#pf-pig)" />
        <ellipse cx="218" cy="168" rx="96" ry="46" fill="url(#pf-shine)" />

        {/* coin slot */}
        <rect x="208" y="122" width="100" height="16" rx="8" fill="#f2a81b" />
        <rect x="220" y="117" width="76" height="12" rx="6" fill="#0b1a3d" transform="rotate(7 258 123)" />

        {/* eyes */}
        <circle cx="206" cy="222" r="13" fill="#0b1a3d" />
        <circle cx="312" cy="222" r="13" fill="#0b1a3d" />
        <circle cx="211" cy="217" r="4.5" fill="#ffffff" />
        <circle cx="317" cy="217" r="4.5" fill="#ffffff" />

        {/* cheeks */}
        <ellipse cx="168" cy="266" rx="24" ry="15" fill="#f38fa8" opacity="0.6" />
        <ellipse cx="350" cy="266" rx="24" ry="15" fill="#f38fa8" opacity="0.6" />

        {/* snout */}
        <ellipse cx="260" cy="268" rx="52" ry="38" fill="#ff9fb2" />
        <ellipse cx="260" cy="262" rx="46" ry="26" fill="url(#pf-shine)" opacity="0.5" />
        <ellipse cx="243" cy="270" rx="8" ry="11" fill="#a64a63" />
        <ellipse cx="277" cy="270" rx="8" ry="11" fill="#a64a63" />
      </g>

      {/* Floating coins */}
      <g>
        <g transform="translate(92 128) rotate(-14)">
          <ellipse cx="0" cy="0" rx="34" ry="34" fill="url(#pf-coin)" />
          <ellipse cx="0" cy="0" rx="24" ry="24" fill="none" stroke="#fff3c4" strokeWidth="4" />
          <path d="M-9-11h18M-9 0h18M-9 11h18M0-11v22" stroke="#d3920d" strokeWidth="5" strokeLinecap="round" />
        </g>
        <g transform="translate(428 142) rotate(12)">
          <ellipse cx="0" cy="0" rx="26" ry="26" fill="url(#pf-coin)" />
          <ellipse cx="0" cy="0" rx="18" ry="18" fill="none" stroke="#fff3c4" strokeWidth="3" />
        </g>
        <g transform="translate(438 322) rotate(-8)">
          <ellipse cx="0" cy="0" rx="22" ry="22" fill="url(#pf-coin)" />
          <ellipse cx="0" cy="0" rx="15" ry="15" fill="none" stroke="#fff3c4" strokeWidth="3" />
        </g>
        <g transform="translate(74 322) rotate(18)">
          <ellipse cx="0" cy="0" rx="18" ry="18" fill="url(#pf-coin)" />
        </g>
        <g transform="translate(258 44) rotate(6)">
          <ellipse cx="0" cy="0" rx="24" ry="24" fill="url(#pf-coin)" />
          <path d="M-7-8h14M-7 0h14M-7 8h14M0-8v16" stroke="#d3920d" strokeWidth="4" strokeLinecap="round" />
        </g>
      </g>

      {/* Sparkles */}
      <g fill="#7d93fa" opacity="0.75">
        <path d="M150 64l5 12 12 5-12 5-5 12-5-12-12-5 12-5z" />
        <path d="M390 236l4 9 9 4-9 4-4 9-4-9-9-4 9-4z" opacity="0.7" />
        <path d="M120 226l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" opacity="0.6" />
      </g>
    </svg>
  );
}
