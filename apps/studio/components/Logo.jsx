import React, { useId } from 'react';

/** The Studio's own logo, the same picture as public/icon.svg. The name goes next to it, so the picture itself is silent. */
export default function Logo({ size = 26 }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden focusable="false" style={{ flex: 'none' }}>
      <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#6d6df0" /><stop offset="1" stopColor="#4646c2" /></linearGradient></defs>
      <rect width="32" height="32" rx="8" fill={`url(#${id})`} />
      <circle cx="11" cy="16" r="4" fill="#fff" /><circle cx="21.5" cy="10" r="3" fill="#fff" opacity=".9" /><circle cx="21.5" cy="22" r="3" fill="#fff" opacity=".9" />
    </svg>
  );
}
