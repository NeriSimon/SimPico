import React from 'react';

interface AvatarPreset {
  bg: string;
  skin: string;
  hair: string;
  shirt: string;
  hairStyle: 'short' | 'bob' | 'long' | 'bald' | 'curly' | 'bun';
  glasses?: boolean;
  beard?: boolean;
}

const PRESETS: AvatarPreset[] = [
  { bg: '#2563eb', skin: '#f1c29b', hair: '#27272a', shirt: '#e2e8f0', hairStyle: 'short', glasses: true },
  { bg: '#7c3aed', skin: '#e8b38c', hair: '#5a3825', shirt: '#f43f5e', hairStyle: 'bob' },
  { bg: '#0891b2', skin: '#d89b72', hair: '#18181b', shirt: '#0ea5e9', hairStyle: 'short', beard: true },
  { bg: '#059669', skin: '#f4cbb0', hair: '#8c5a2b', shirt: '#fbbf24', hairStyle: 'long' },
  { bg: '#d97706', skin: '#c6865c', hair: '#1f2937', shirt: '#f8fafc', hairStyle: 'bald', glasses: true, beard: true },
  { bg: '#dc2626', skin: '#f0bfa0', hair: '#3b2416', shirt: '#38bdf8', hairStyle: 'bun' },
  { bg: '#4f46e5', skin: '#e5b28e', hair: '#9ca3af', shirt: '#1e293b', hairStyle: 'short', glasses: true },
  { bg: '#db2777', skin: '#d1926c', hair: '#1f1613', shirt: '#a78bfa', hairStyle: 'curly' },
  { bg: '#0d9488', skin: '#f2c8a5', hair: '#6b3f20', shirt: '#22c55e', hairStyle: 'short', beard: true },
  { bg: '#65a30d', skin: '#e9b995', hair: '#292524', shirt: '#f97316', hairStyle: 'long', glasses: true },
  { bg: '#ea580c', skin: '#b5744a', hair: '#111827', shirt: '#facc15', hairStyle: 'short' },
  { bg: '#9333ea', skin: '#f4cbb0', hair: '#a16207', shirt: '#e0e7ff', hairStyle: 'bob', glasses: true },
  { bg: '#0284c7', skin: '#e0aa84', hair: '#451a03', shirt: '#ef4444', hairStyle: 'curly', beard: true },
  { bg: '#16a34a', skin: '#c88961', hair: '#27272a', shirt: '#ec4899', hairStyle: 'bun' },
  { bg: '#475569', skin: '#f2c5a0', hair: '#cbd5e1', shirt: '#0ea5e9', hairStyle: 'bald', glasses: true },
  { bg: '#e11d48', skin: '#e8b590', hair: '#1c1917', shirt: '#fde047', hairStyle: 'long' },
  { bg: '#ca8a04', skin: '#d4956d', hair: '#3f2718', shirt: '#34d399', hairStyle: 'short', beard: true },
  { bg: '#0f766e', skin: '#f3c6a3', hair: '#713f12', shirt: '#f472b6', hairStyle: 'curly' },
];

export const AVATAR_COUNT = PRESETS.length;

export const AvatarSvg: React.FC<{ id: number; size?: number; className?: string }> = ({
  id,
  size = 40,
  className = '',
}) => {
  const p = PRESETS[Math.abs(id) % PRESETS.length];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={`rounded-full shrink-0 ${className}`}
      aria-hidden="true"
    >
      <circle cx="32" cy="32" r="32" fill={p.bg} />
      {/* Hombros / traje */}
      <path d="M12 64c2-13 10-20 20-20s18 7 20 20z" fill={p.shirt} />
      <path d="M27 44l5 9 5-9" fill="#0f172a" opacity="0.22" />
      {/* Pelo largo detrás */}
      {p.hairStyle === 'long' && (
        <path d="M16 27c0-11 7-16 16-16s16 5 16 16v18H16z" fill={p.hair} />
      )}
      {p.hairStyle === 'bob' && (
        <path d="M17 27c0-10 6-16 15-16s15 6 15 16v13H17z" fill={p.hair} />
      )}
      {p.hairStyle === 'bun' && <circle cx="32" cy="11" r="7" fill={p.hair} />}
      {/* Cuello */}
      <rect x="27" y="38" width="10" height="9" rx="3" fill={p.skin} />
      {/* Cara */}
      <ellipse cx="32" cy="28" rx="12" ry="13.5" fill={p.skin} />
      {/* Pelo superior */}
      {p.hairStyle === 'short' && (
        <path d="M19.5 25c0-9 5.5-14 12.5-14s12.5 5 12.5 14c-2-5-6-7-12.5-7S21.5 20 19.5 25z" fill={p.hair} />
      )}
      {p.hairStyle === 'curly' && (
        <>
          <circle cx="22" cy="17" r="6" fill={p.hair} />
          <circle cx="29" cy="13" r="6.5" fill={p.hair} />
          <circle cx="36" cy="13.5" r="6.5" fill={p.hair} />
          <circle cx="42" cy="18" r="6" fill={p.hair} />
        </>
      )}
      {(p.hairStyle === 'long' || p.hairStyle === 'bob' || p.hairStyle === 'bun') && (
        <path d="M20 24c1.5-8 6-11 12-11s10.5 3 12 11c-3-4-7-5-12-5s-9 1-12 5z" fill={p.hair} />
      )}
      {/* Barba */}
      {p.beard && (
        <path d="M20.5 30c0 7 5 12 11.5 12s11.5-5 11.5-12c-2 4-5.5 5.5-11.5 5.5S22.5 34 20.5 30z" fill={p.hair} opacity="0.82" />
      )}
      {/* Ojos */}
      <circle cx="27" cy="28" r="1.8" fill="#1e293b" />
      <circle cx="37" cy="28" r="1.8" fill="#1e293b" />
      {/* Anteojos */}
      {p.glasses && (
        <g stroke="#0f172a" strokeWidth="1.6" fill="rgba(255,255,255,0.2)">
          <rect x="22.5" y="24.5" width="8.5" height="6.5" rx="2" />
          <rect x="33" y="24.5" width="8.5" height="6.5" rx="2" />
          <line x1="31" y1="27.5" x2="33" y2="27.5" />
        </g>
      )}
      {/* Sonrisa */}
      <path d="M28 34.5c1.2 1.4 2.6 2 4 2s2.8-.6 4-2" stroke="#7c2d12" strokeWidth="1.7" fill="none" strokeLinecap="round" />
    </svg>
  );
};
