export function IconSearch({ className = 'h-5 w-5 shrink-0' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
      <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.2" />
      <path d="M16 16.5 20 20.5" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

export function IconHeart({ className = 'h-5 w-5 shrink-0', filled = false }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill={filled ? 'currentColor' : 'none'}
      aria-hidden="true"
    >
      <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 5.6-7 10-7 10Z" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

export function IconBag({ className = 'h-5 w-5 shrink-0' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
      <path d="M6 8h12l-1 12H7L6 8Z" stroke="currentColor" strokeWidth="1.2" />
      <path d="M9 8V7a3 3 0 0 1 6 0v1" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

export function IconMenu({ className = 'h-5 w-5 shrink-0' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
      <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

export function IconClose({ className = 'h-5 w-5 shrink-0' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
      <path d="M6 6 18 18M18 6 6 18" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

export function IconArrow({ className = 'h-4 w-4 shrink-0' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

export function IconPlus({ className = 'h-5 w-5 shrink-0' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
      <path d="M12 6v12M6 12h12" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

export function IconMinus({ className = 'h-5 w-5 shrink-0' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
      <path d="M6 12h12" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

export function IconHome({ className = 'h-5 w-5 shrink-0' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
      <path d="M4 11.5 12 5l8 6.5" stroke="currentColor" strokeWidth="1.2" />
      <path d="M7 10.5V19h10v-8.5" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

export function IconUser({ className = 'h-5 w-5 shrink-0' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
      <circle cx="12" cy="8" r="3.25" stroke="currentColor" strokeWidth="1.2" />
      <path d="M5.5 19c1.4-3.2 3.7-4.75 6.5-4.75S16.1 15.8 17.5 19" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

export function IconWhatsapp({ className = 'h-6 w-6 shrink-0' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">
      <path d="M12.04 2C6.58 2 2.15 6.4 2.15 11.83c0 1.74.46 3.44 1.34 4.94L2 22l5.39-1.41a10.1 10.1 0 0 0 4.65 1.12h.01c5.46 0 9.89-4.4 9.89-9.84C21.94 6.4 17.5 2 12.04 2Zm5.77 13.99c-.24.68-1.4 1.25-1.94 1.33-.5.07-1.13.1-1.82-.11-.42-.13-.95-.31-1.64-.6-2.89-1.25-4.77-4.16-4.92-4.36-.14-.2-1.18-1.56-1.18-2.98 0-1.41.74-2.11 1-2.4.26-.28.57-.35.76-.35h.55c.17 0 .41-.07.64.49.24.58.82 2 .89 2.15.07.14.12.31.02.5-.1.2-.14.31-.28.48-.14.16-.3.37-.42.49-.14.14-.29.29-.12.57.16.28.73 1.2 1.56 1.94 1.07.96 1.97 1.26 2.25 1.4.28.14.44.12.61-.07.16-.2.7-.81.89-1.09.19-.28.37-.23.63-.14.26.1 1.64.77 1.92.91.28.14.47.21.54.33.07.12.07.68-.17 1.36Z" />
    </svg>
  );
}

function StrokeIcon({ className, width = 40, height = 40, children }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      width={width}
      height={height}
      fill="none"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export function IconMessage({ className = 'h-10 w-10 shrink-0' }) {
  return (
    <StrokeIcon className={className}>
      <path d="M4 5h16v11H9l-5 4Z" stroke="currentColor" strokeWidth="1.4" />
      <path d="M8 9h8M8 12h5" stroke="currentColor" strokeWidth="1.4" />
    </StrokeIcon>
  );
}

export function IconLayoutGrid({ className = 'h-10 w-10 shrink-0' }) {
  return (
    <StrokeIcon className={className}>
      <rect x="3" y="4" width="8" height="10" stroke="currentColor" strokeWidth="1.4" />
      <rect x="13" y="4" width="8" height="6" stroke="currentColor" strokeWidth="1.4" />
      <rect x="13" y="12" width="8" height="8" stroke="currentColor" strokeWidth="1.4" />
      <rect x="3" y="16" width="8" height="4" stroke="currentColor" strokeWidth="1.4" />
    </StrokeIcon>
  );
}

export function IconPlayCircle({ className = 'h-10 w-10 shrink-0' }) {
  return (
    <StrokeIcon className={className}>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.4" />
      <path d="M10 8l6 4-6 4Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
    </StrokeIcon>
  );
}

export function IconScanFrame({ className = 'h-10 w-10 shrink-0' }) {
  return (
    <StrokeIcon className={className}>
      <path d="M4 6h16v13H4Z" stroke="currentColor" strokeWidth="1.4" />
      <path d="M9 10h6v5H9Z" stroke="currentColor" strokeWidth="1.4" />
      <path d="M2 4V2h4M22 4V2h-4M2 20v2h4M22 20v2h-4" stroke="currentColor" strokeWidth="1.4" />
    </StrokeIcon>
  );
}

export function IconFoldedMap({ className = 'h-10 w-10 shrink-0' }) {
  return (
    <StrokeIcon className={className}>
      <path d="M3 6l6 3v11l-6-3ZM9 9l6-3v11l-6 3M15 6l6 3v11l-6-3" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
    </StrokeIcon>
  );
}

export function IconPalette({ className = 'h-10 w-10 shrink-0' }) {
  return (
    <StrokeIcon className={className}>
      <circle cx="8" cy="9" r="3" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="16" cy="9" r="3" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="12" cy="16" r="3" stroke="currentColor" strokeWidth="1.4" />
    </StrokeIcon>
  );
}

export function IconSearchPlus({ className = 'h-10 w-10 shrink-0' }) {
  return (
    <StrokeIcon className={className}>
      <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.4" />
      <path d="m20 20-4-4M8 11h6M11 8v6" stroke="currentColor" strokeWidth="1.4" />
    </StrokeIcon>
  );
}

export function IconSearchMinus({ className = 'h-10 w-10 shrink-0' }) {
  return (
    <StrokeIcon className={className}>
      <circle cx="10" cy="10" r="6" stroke="currentColor" strokeWidth="1.4" />
      <path d="m20 20-5.5-5.5M7 10h6" stroke="currentColor" strokeWidth="1.4" />
    </StrokeIcon>
  );
}

export function IconShieldCheck({ className = 'h-10 w-10 shrink-0' }) {
  return (
    <StrokeIcon className={className}>
      <path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="m9 12 2 2 4-4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </StrokeIcon>
  );
}
