interface FinnishFlagMarkProps {
  className?: string;
}

/**
 * Clean geometric Siniristilippu (Finnish flag) emblem following official 11:18 proportions:
 * Vertical units: 4 (white) + 3 (blue) + 4 (white) = 11
 * Horizontal units: 5 (white) + 3 (blue) + 10 (white) = 18
 */
export function FinnishFlagMark({ className = "w-7 h-[17px]" }: FinnishFlagMarkProps) {
  return (
    <svg
      viewBox="0 0 18 11"
      aria-hidden="true"
      className={`rounded-[2px] border border-[#D9E2EE] shrink-0 ${className}`}
    >
      <rect width="18" height="11" fill="#FFFFFF" />
      <rect x="5" y="0" width="3" height="11" fill="#002F6C" />
      <rect x="0" y="4" width="18" height="3" fill="#002F6C" />
    </svg>
  );
}
