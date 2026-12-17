const svgProps = (size = 16, className = '', style = undefined) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.9,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  className,
  style: { flexShrink: 0, display: 'inline-block', verticalAlign: 'middle', ...style },
  'aria-hidden': true,
});

// ── Location & Maps ──────────────────────────────────────────────────────────
export const IconPin = ({ size = 16, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <path
      d="M12 21s7-5.8 7-11.5a7 7 0 1 0-14 0C5 15.2 12 21 12 21z"
      fill="currentColor"
      fillOpacity="0.14"
    />
    <circle cx="12" cy="9.5" r="2.5" />
  </svg>
);

export const IconCrosshair = ({ size = 16, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <circle cx="12" cy="12" r="7" fill="currentColor" fillOpacity="0.1" />
    <circle cx="12" cy="12" r="2.5" fill="currentColor" stroke="none" />
    <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
  </svg>
);

export const IconMap = ({ size = 16, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <polygon
      points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"
      fill="currentColor"
      fillOpacity="0.12"
    />
    <path d="M9 3v15M15 6v15" />
  </svg>
);

// ── Status & Actions ─────────────────────────────────────────────────────────
export const IconCheckCircle = ({ size = 16, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <circle cx="12" cy="12" r="9.5" fill="currentColor" fillOpacity="0.16" />
    <path d="M8.5 12.3l2.4 2.4 4.8-5" strokeWidth="2.1" />
  </svg>
);

export const IconCheck = ({ size = 15, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <polyline points="20 6 9 17 4 12" strokeWidth="2.4" />
  </svg>
);

export const IconAlert = ({ size = 16, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <path
      d="M10.3 3.9L2.2 18a2 2 0 0 0 1.7 3h16.2a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"
      fill="currentColor"
      fillOpacity="0.14"
    />
    <path d="M12 9v4.5M12 17.2h.01" strokeWidth="2.1" />
  </svg>
);

export const IconSpinner = ({ size = 15, className = '', style }) => (
  <svg
    {...svgProps(size, className, {
      animation: 'spin 0.9s linear infinite',
      ...style,
    })}
  >
    <circle cx="12" cy="12" r="9" strokeOpacity="0.25" />
    <path d="M21 12a9 9 0 0 0-9-9" strokeWidth="2.2" />
  </svg>
);

// ── Laundry Weight Scale Tiers (1-5kg -> >10kg) ──────────────────────────────
export const IconScale = ({ size = 16, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <path d="M5 7h14l1.5 11.5a2 2 0 0 1-2 2.5H5.5a2 2 0 0 1-2-2.5L5 7z" fill="currentColor" fillOpacity="0.12" />
    <path d="M9 7a3 3 0 0 1 6 0" />
    <circle cx="12" cy="13.5" r="3" />
    <path d="M12 13.5l1.4-1.4" />
  </svg>
);

export const IconBasket = ({ size = 16, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <path d="M4.5 10h15l-1.4 8.2a2 2 0 0 1-2 1.8H7.9a2 2 0 0 1-2-1.8L4.5 10z" fill="currentColor" fillOpacity="0.14" />
    <path d="M3 10h18M8.5 10l2-5M15.5 10l-2-5M9.5 13.5v3M14.5 13.5v3" />
  </svg>
);

export const IconLaundryBag = ({ size = 16, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <path
      d="M8.5 6.5L7 4h10l-1.5 2.5C18 8 19.5 11 19.5 15a5.5 5.5 0 0 1-5.5 5.5h-4A5.5 5.5 0 0 1 4.5 15c0-4 1.5-7 4-8.5z"
      fill="currentColor"
      fillOpacity="0.14"
    />
    <path d="M8.5 6.5h7M10 12.5h4" />
  </svg>
);

export const IconHeavyLoad = ({ size = 16, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <rect x="3.5" y="14.5" width="17" height="5" rx="1.6" fill="currentColor" fillOpacity="0.18" />
    <rect x="4.5" y="9" width="15" height="4.5" rx="1.5" fill="currentColor" fillOpacity="0.12" />
    <rect x="6" y="4" width="12" height="4" rx="1.4" />
  </svg>
);

// ── Detergents & Care ────────────────────────────────────────────────────────
export const IconBottle = ({ size = 16, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <path d="M9 3h5v2.5H9z" fill="currentColor" fillOpacity="0.2" />
    <path
      d="M8.5 5.5h6l2.8 3.6c.4.5.7 1.2.7 1.9v7.8a2.2 2.2 0 0 1-2.2 2.2H8.2A2.2 2.2 0 0 1 6 18.8v-9.3c0-1.6 1-3.1 2.5-4z"
      fill="currentColor"
      fillOpacity="0.12"
    />
    <path d="M14.5 9.5v4.5" strokeWidth="2.1" />
    <path d="M9.5 14h2.5" />
  </svg>
);

export const IconLeaf = ({ size = 16, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <path
      d="M19.5 4.5C13 4.5 7 7.5 5.5 14.5c-.4 1.7-.3 3.2.2 4.5 4.2-.2 8.2-2 10.6-5 2.4-2.9 3.2-6.2 3.2-9.5z"
      fill="currentColor"
      fillOpacity="0.16"
    />
    <path d="M5 19c3-3.5 7-7 11.5-10" />
  </svg>
);

export const IconSparkle = ({ size = 16, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <path
      d="M11 3l1.7 5.3L18 10l-5.3 1.7L11 17l-1.7-5.3L4 10l5.3-1.7L11 3z"
      fill="currentColor"
      fillOpacity="0.16"
    />
    <path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2z" />
  </svg>
);

export const IconBabyCare = ({ size = 16, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <path
      d="M12 20s-7-4.5-7-9.8A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 7 3.2C19 15.5 12 20 12 20z"
      fill="currentColor"
      fillOpacity="0.16"
    />
    <path d="M12 11v4M10 13h4" strokeWidth="1.8" />
  </svg>
);

export const IconBubbles = ({ size = 16, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <circle cx="9.5" cy="14" r="5" fill="currentColor" fillOpacity="0.14" />
    <circle cx="17" cy="8.5" r="3.2" fill="currentColor" fillOpacity="0.14" />
    <circle cx="17.5" cy="17" r="2" />
  </svg>
);

export const IconShield = ({ size = 16, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <path
      d="M12 3l7.5 3v5.5c0 4.6-3.2 8.2-7.5 9.5-4.3-1.3-7.5-4.9-7.5-9.5V6L12 3z"
      fill="currentColor"
      fillOpacity="0.14"
    />
    <path d="M9.5 12l1.8 1.8 3.6-3.8" />
  </svg>
);

export const IconGift = ({ size = 16, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <rect x="3.5" y="8" width="17" height="4" rx="1" fill="currentColor" fillOpacity="0.16" />
    <path d="M5.5 12h13v7.5a1.5 1.5 0 0 1-1.5 1.5H7a1.5 1.5 0 0 1-1.5-1.5V12z" fill="currentColor" fillOpacity="0.08" />
    <path d="M12 8v13M12 8H9.2a2 2 0 1 1 0-4C11.2 4 12 8 12 8zm0 0h2.8a2 2 0 1 0 0-4C12.8 4 12 8 12 8z" />
  </svg>
);

// ── Softeners & Scents ───────────────────────────────────────────────────────
export const IconFlower = ({ size = 16, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <circle cx="12" cy="6.5" r="2.6" fill="currentColor" fillOpacity="0.15" />
    <circle cx="17.2" cy="10.2" r="2.6" fill="currentColor" fillOpacity="0.15" />
    <circle cx="15.2" cy="16.3" r="2.6" fill="currentColor" fillOpacity="0.15" />
    <circle cx="8.8" cy="16.3" r="2.6" fill="currentColor" fillOpacity="0.15" />
    <circle cx="6.8" cy="10.2" r="2.6" fill="currentColor" fillOpacity="0.15" />
    <circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" />
  </svg>
);

export const IconSun = ({ size = 16, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <circle cx="12" cy="12" r="4.2" fill="currentColor" fillOpacity="0.18" />
    <path d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6" />
  </svg>
);

export const IconBan = ({ size = 16, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <circle cx="12" cy="12" r="9" />
    <path d="M5.7 5.7l12.6 12.6" />
  </svg>
);

// ── Delivery, Store, Order & Account ─────────────────────────────────────────
export const IconBolt = ({ size = 16, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <polygon points="13 2 4.5 13.5 11.5 13.5 10.5 22 19.5 10.5 12.5 10.5 13 2" fill="currentColor" fillOpacity="0.16" />
  </svg>
);

export const IconTruck = ({ size = 16, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <path d="M2.5 6h12v10h-12z" fill="currentColor" fillOpacity="0.12" />
    <path d="M14.5 9.5h4.2l2.8 3.2V16h-7V9.5z" />
    <circle cx="7" cy="17.5" r="2" />
    <circle cx="17.5" cy="17.5" r="2" />
  </svg>
);

export const IconClock = ({ size = 15, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity="0.1" />
    <path d="M12 7.5V12l3 2" />
  </svg>
);

export const IconStore = ({ size = 16, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <path d="M3 9l1.5-5h15L21 9a3 3 0 0 1-3 2 3 3 0 0 1-3-2 3 3 0 0 1-3 2 3 3 0 0 1-3-2 3 3 0 0 1-3 2 3 3 0 0 1-3-2z" fill="currentColor" fillOpacity="0.14" />
    <path d="M5 11v9h14v-9M9.5 20v-5.5h5V20" />
  </svg>
);

export const IconScooter = ({ size = 16, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <circle cx="6.5" cy="17.5" r="2.5" />
    <circle cx="18" cy="17.5" r="2.5" />
    <path d="M9 17.5h5.5l2-7h2M13 6h3.5l1.5 4.5M5 12h7l1.5 5.5" />
  </svg>
);

export const IconPhone = ({ size = 15, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <path
      d="M21 16.5v3a2 2 0 0 1-2.2 2 19 19 0 0 1-8.4-3A18.7 18.7 0 0 1 4.5 12.6a19 19 0 0 1-3-8.4A2 2 0 0 1 3.5 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.4 2L7.5 9.7a15 15 0 0 0 6.8 6.8l1.3-1.3a2 2 0 0 1 2-.4c.9.3 1.8.6 2.7.7A2 2 0 0 1 21 16.5z"
      fill="currentColor"
      fillOpacity="0.12"
    />
  </svg>
);

export const IconMail = ({ size = 15, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <rect x="3" y="5" width="18" height="14" rx="2.5" fill="currentColor" fillOpacity="0.12" />
    <path d="M3.8 6.5L12 12.5l8.2-6" />
  </svg>
);

export const IconEdit = ({ size = 15, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" fill="currentColor" fillOpacity="0.14" />
  </svg>
);

export const IconUser = ({ size = 16, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <circle cx="12" cy="8" r="4" fill="currentColor" fillOpacity="0.14" />
    <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
  </svg>
);

export const IconLock = ({ size = 16, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" fill="currentColor" fillOpacity="0.14" />
    <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    <circle cx="12" cy="15.5" r="1.2" fill="currentColor" stroke="none" />
  </svg>
);

export const IconChat = ({ size = 16, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <path
      d="M21 14a2 2 0 0 1-2 2H7.5L4 19.5V5a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2z"
      fill="currentColor"
      fillOpacity="0.14"
    />
  </svg>
);

export const IconCard = ({ size = 16, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <rect x="2.5" y="5" width="19" height="14" rx="2.5" fill="currentColor" fillOpacity="0.12" />
    <path d="M2.5 9.5h19M6.5 14.5h4" />
  </svg>
);

export const IconCamera = ({ size = 16, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <path d="M4 7.5h3l1.5-2.5h7L17 7.5h3a1.5 1.5 0 0 1 1.5 1.5v9.5A1.5 1.5 0 0 1 20 20H4a1.5 1.5 0 0 1-1.5-1.5V9A1.5 1.5 0 0 1 4 7.5z" fill="currentColor" fillOpacity="0.12" />
    <circle cx="12" cy="13.5" r="3.2" />
  </svg>
);

export const IconSearch = ({ size = 16, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <circle cx="11" cy="11" r="7" fill="currentColor" fillOpacity="0.1" />
    <path d="M20 20l-3.8-3.8" strokeWidth="2.1" />
  </svg>
);

export const IconSave = ({ size = 16, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <path
      d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"
      fill="currentColor"
      fillOpacity="0.12"
    />
    <polyline points="17 21 17 13 7 13 7 21" />
    <polyline points="7 3 7 8 15 8" />
  </svg>
);

export const IconGlobe = ({ size = 16, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity="0.1" />
    <line x1="3" y1="12" x2="21" y2="12" />
    <path d="M12 3a13.5 13.5 0 0 1 3.6 9 13.5 13.5 0 0 1-3.6 9 13.5 13.5 0 0 1-3.6-9A13.5 13.5 0 0 1 12 3z" />
  </svg>
);

export const IconEye = ({ size = 16, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <path
      d="M2.2 12s3.5-6.5 9.8-6.5S21.8 12 21.8 12s-3.5 6.5-9.8 6.5S2.2 12 2.2 12z"
      fill="currentColor"
      fillOpacity="0.12"
    />
    <circle cx="12" cy="12" r="2.8" />
  </svg>
);

export const IconSettings = ({ size = 16, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <circle cx="12" cy="12" r="3" fill="currentColor" fillOpacity="0.14" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </svg>
);

export const IconUpload = ({ size = 16, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="17 8 12 3 7 8" />
    <line x1="12" y1="3" x2="12" y2="15" />
  </svg>
);

export const IconLink = ({ size = 16, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
    <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
  </svg>
);

export const IconRefresh = ({ size = 15, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <polyline points="23 4 23 10 17 10" />
    <polyline points="1 20 1 14 7 14" />
    <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
  </svg>
);

export const IconFileText = ({ size = 16, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <path
      d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"
      fill="currentColor"
      fillOpacity="0.12"
    />
    <polyline points="14 2 14 8 20 8" />
    <line x1="16" y1="13" x2="8" y2="13" />
    <line x1="16" y1="17" x2="8" y2="17" />
    <line x1="10" y1="9" x2="8" y2="9" />
  </svg>
);

export const IconCoins = ({ size = 16, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <circle cx="9.5" cy="9.5" r="5.5" fill="currentColor" fillOpacity="0.14" />
    <path d="M14.7 10.6A5.5 5.5 0 1 1 10.6 14.7" />
    <path d="M9.5 7v5M8 8.5h3" />
  </svg>
);

export const IconStar = ({ size = 15, className = '', style }) => (
  <svg {...svgProps(size, className, style)}>
    <polygon
      points="12 2.8 14.9 8.7 21.4 9.6 16.7 14.2 17.8 20.7 12 17.6 6.2 20.7 7.3 14.2 2.6 9.6 9.1 8.7 12 2.8"
      fill="currentColor"
      fillOpacity="0.16"
    />
  </svg>
);

export const IconBanCircle = IconBan;
