const TEAL_700 = "#0443a0";
const TEAL_500 = "#2868bb";
const TEAL_300 = "#8eb1df";
const TEAL_200 = "#bfd3ec";
const TEAL_100 = "#e5eef8";
const AMBER = "#f59e0b";
const INK = "#032b66";

/** Shared decorative background: soft blob, dotted arc, and floating dots. */
function Backdrop() {
  return (
    <g>
      <path
        d="M0 118C58 78 118 62 180 78c62 16 118 54 180 38v244H0V118Z"
        fill={TEAL_100}
      />
      <path
        d="M0 210c62-44 124-52 186-26 62 26 112 58 174 34v142H0V210Z"
        fill={TEAL_200}
        opacity="0.75"
      />
      <path
        d="M18 300c56-52 104-36 152-8s92 34 172-4"
        fill="none"
        stroke={TEAL_300}
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray="2 12"
        opacity="0.9"
      />
      <circle cx="62" cy="96" r="7" fill={TEAL_300} opacity="0.55" />
      <circle cx="304" cy="150" r="5" fill={TEAL_500} opacity="0.35" />
      <circle cx="278" cy="86" r="10" fill={TEAL_200} />
    </g>
  );
}

export function ScanIllustration() {
  return (
    <svg viewBox="0 0 360 360" className="h-full w-full" aria-hidden="true" role="presentation">
      <Backdrop />
      <g>
        <rect x="104" y="74" width="152" height="212" rx="26" fill="#ffffff" stroke={INK} strokeWidth="4" />
        <rect x="118" y="96" width="124" height="150" rx="14" fill={TEAL_100} />
        {/* QR modules */}
        <g fill={TEAL_700}>
          <rect x="134" y="112" width="30" height="30" rx="5" />
          <rect x="196" y="112" width="30" height="30" rx="5" />
          <rect x="134" y="174" width="30" height="30" rx="5" />
        </g>
        <g fill={TEAL_500}>
          <rect x="142" y="120" width="14" height="14" rx="3" />
          <rect x="204" y="120" width="14" height="14" rx="3" />
          <rect x="142" y="182" width="14" height="14" rx="3" />
        </g>
        <g fill={TEAL_700} opacity="0.85">
          <rect x="176" y="150" width="10" height="10" rx="2" />
          <rect x="192" y="150" width="10" height="10" rx="2" />
          <rect x="208" y="150" width="10" height="10" rx="2" />
          <rect x="176" y="166" width="10" height="10" rx="2" />
          <rect x="208" y="166" width="10" height="10" rx="2" />
          <rect x="192" y="182" width="10" height="10" rx="2" />
          <rect x="208" y="198" width="10" height="10" rx="2" />
        </g>
        {/* Scan frame corners */}
        <g fill="none" stroke={AMBER} strokeWidth="6" strokeLinecap="round">
          <path d="M96 116v-22a10 10 0 0 1 10-10h22" />
          <path d="M264 116v-22a10 10 0 0 0-10-10h-22" />
          <path d="M96 226v22a10 10 0 0 0 10 10h22" />
          <path d="M264 226v22a10 10 0 0 1-10 10h-22" />
        </g>
        <rect x="148" y="262" width="64" height="8" rx="4" fill={TEAL_200} />
        {/* Check badge */}
        <circle cx="258" cy="252" r="26" fill={TEAL_700} />
        <path d="M246 252l8 9 16-18" fill="none" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

export function OmprengIllustration() {
  return (
    <svg viewBox="0 0 360 360" className="h-full w-full" aria-hidden="true" role="presentation">
      <Backdrop />
      <g>
        {/* Steam */}
        <g fill="none" stroke={TEAL_300} strokeWidth="4" strokeLinecap="round" opacity="0.8">
          <path d="M150 78c-10-12 10-20 0-32" />
          <path d="M180 70c-10-12 10-20 0-32" />
          <path d="M210 78c-10-12 10-20 0-32" />
        </g>
        {/* Tiffin stack */}
        <rect x="96" y="238" width="168" height="46" rx="16" fill={TEAL_700} />
        <rect x="96" y="232" width="168" height="14" rx="7" fill={TEAL_500} />
        <rect x="104" y="180" width="152" height="46" rx="16" fill="#ffffff" stroke={TEAL_700} strokeWidth="4" />
        <rect x="104" y="174" width="152" height="14" rx="7" fill={TEAL_200} />
        <rect x="112" y="124" width="136" height="46" rx="16" fill="#ffffff" stroke={TEAL_700} strokeWidth="4" />
        <rect x="112" y="118" width="136" height="14" rx="7" fill={TEAL_200} />
        {/* Handle */}
        <path d="M150 112c0-16 60-16 60 0" fill="none" stroke={TEAL_700} strokeWidth="6" strokeLinecap="round" />
        <rect x="156" y="100" width="48" height="10" rx="5" fill={AMBER} />
        {/* Clips */}
        <rect x="92" y="196" width="16" height="30" rx="6" fill={AMBER} />
        <rect x="252" y="196" width="16" height="30" rx="6" fill={AMBER} />
        <rect x="88" y="248" width="16" height="30" rx="6" fill={AMBER} />
        <rect x="256" y="248" width="16" height="30" rx="6" fill={AMBER} />
        {/* Plate shadow */}
        <ellipse cx="180" cy="296" rx="96" ry="10" fill={TEAL_200} opacity="0.8" />
      </g>
    </svg>
  );
}

export function RecapIllustration() {
  return (
    <svg viewBox="0 0 360 360" className="h-full w-full" aria-hidden="true" role="presentation">
      <Backdrop />
      <g>
        <rect x="82" y="92" width="196" height="180" rx="22" fill="#ffffff" stroke={INK} strokeWidth="4" />
        {/* Bars */}
        <rect x="108" y="196" width="26" height="50" rx="8" fill={TEAL_200} />
        <rect x="146" y="170" width="26" height="76" rx="8" fill={TEAL_500} />
        <rect x="184" y="140" width="26" height="106" rx="8" fill={TEAL_700} />
        <rect x="222" y="182" width="26" height="64" rx="8" fill={AMBER} />
        <rect x="108" y="258" width="144" height="4" rx="2" fill={TEAL_100} />
        {/* Header line */}
        <rect x="108" y="116" width="72" height="10" rx="5" fill={TEAL_700} opacity="0.85" />
        <rect x="108" y="136" width="112" height="8" rx="4" fill={TEAL_100} />
        {/* Check bubble */}
        <circle cx="258" cy="104" r="24" fill={TEAL_700} />
        <path d="M248 104l7 8 14-16" fill="none" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="96" cy="120" r="8" fill={AMBER} opacity="0.9" />
      </g>
    </svg>
  );
}
