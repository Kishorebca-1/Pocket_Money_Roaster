import { useId } from 'react';
import type { Mentor } from '@pocket-roast/shared';

/**
 * Original, code-drawn anime-inspired avatar for each mentor. These are abstract
 * illustrations created for Pocket Roast AI — not likenesses of any existing character.
 */
export function MentorAvatar({ mentor, className = 'h-20 w-20' }: { mentor: Mentor; className?: string }): JSX.Element {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9]/g, '');
  const { background, primary, accent, glow } = mentor.palette;

  return (
    <svg viewBox="0 0 120 120" className={`shrink-0 rounded-2xl ${className}`} role="img" aria-label={`Original illustration of ${mentor.name}, ${mentor.archetype}`}>
      <defs>
        <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={background} />
          <stop offset="100%" stopColor={primary} />
        </linearGradient>
        <linearGradient id={`${uid}-hair`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={glow} />
          <stop offset="100%" stopColor={primary} />
        </linearGradient>
        <clipPath id={`${uid}-clip`}>
          <rect width="120" height="120" rx="22" />
        </clipPath>
      </defs>

      <g clipPath={`url(#${uid}-clip)`}>
        <rect width="120" height="120" fill={`url(#${uid}-bg)`} />
        <circle cx="94" cy="22" r="30" fill={glow} opacity="0.22" />
        <circle cx="18" cy="100" r="34" fill={accent} opacity="0.16" />

        {/* shoulders / outfit */}
        <path d="M14 120c2-22 18-33 46-33s44 11 46 33Z" fill={background} />
        <path d="M42 92c7 8 29 8 36 0l6 28H36Z" fill={primary} />
        <path d="M60 96v24" stroke={accent} strokeWidth="3" strokeLinecap="round" opacity="0.8" />

        {/* neck + face */}
        <rect x="52" y="78" width="16" height="16" rx="7" fill="#f3c9ad" />
        <ellipse cx="60" cy="58" rx="25" ry="28" fill="#f8d7bd" />
        <ellipse cx="36" cy="62" rx="4" ry="6" fill="#f0c3a4" />
        <ellipse cx="84" cy="62" rx="4" ry="6" fill="#f0c3a4" />

        {mentor.id === 'kael' && (
          <>
            <path d="M33 48c4-19 17-28 28-28 12 0 22 6 27 20-10-6-17-7-26-3-9-4-19-1-29 11Z" fill={`url(#${uid}-hair)`} />
            <path d="M39 24 44 10l9 8 7-13 8 13 9-8 5 14Z" fill={glow} opacity="0.9" />
            <rect x="32" y="42" width="56" height="6" rx="3" fill={accent} />
            <path d="M45 59l12-3M75 59l-12-3" stroke={background} strokeWidth="3.2" strokeLinecap="round" />
            <circle cx="50" cy="64" r="3.4" fill={background} />
            <circle cx="70" cy="64" r="3.4" fill={background} />
            <path d="M53 74c4 2 10 2 14 0" stroke="#9c5a4a" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          </>
        )}

        {mentor.id === 'sora' && (
          <>
            <path d="M33 56c-2-22 10-36 28-36 19 0 29 13 27 37-5-9-10-14-18-17-10 8-22 11-37 16Z" fill={`url(#${uid}-hair)`} />
            <path d="M83 34c8 8 9 20 6 30-3-9-6-15-12-21Z" fill={glow} opacity="0.75" />
            <rect x="38" y="56" width="18" height="13" rx="5" fill="none" stroke={background} strokeWidth="2.6" />
            <rect x="64" y="56" width="18" height="13" rx="5" fill="none" stroke={background} strokeWidth="2.6" />
            <path d="M56 62h8" stroke={background} strokeWidth="2.6" strokeLinecap="round" />
            <circle cx="47" cy="62.5" r="2.6" fill={background} />
            <circle cx="73" cy="62.5" r="2.6" fill={background} />
            <path d="M54 76c4 1 8 1 12 0" stroke="#9c5a4a" strokeWidth="2.2" strokeLinecap="round" fill="none" />
            <path d="M60 92l8 7-8 7-8-7Z" fill={accent} />
          </>
        )}

        {mentor.id === 'mira' && (
          <>
            <circle cx="92" cy="42" r="14" fill={`url(#${uid}-hair)`} />
            <path d="M32 60c-3-24 9-40 29-40 19 0 30 14 27 39-6-10-10-16-19-20-8 9-21 15-37 21Z" fill={`url(#${uid}-hair)`} />
            <path d="M28 48c-8 4-10 16-6 26 5-4 8-9 10-16Z" fill={glow} opacity="0.8" />
            <circle cx="86" cy="38" r="3.5" fill={accent} />
            <circle cx="51" cy="64" r="4" fill={background} />
            <circle cx="52.4" cy="62.7" r="1.3" fill="#ffffff" />
            <circle cx="70" cy="64" r="4" fill={background} />
            <circle cx="71.4" cy="62.7" r="1.3" fill="#ffffff" />
            <path d="M52 75c5 4 12 4 17 0" stroke="#9c5a4a" strokeWidth="2.4" strokeLinecap="round" fill="none" />
            <path d="M60 92l5 5-5 5-5-5Z" fill={accent} />
          </>
        )}

        {mentor.id === 'orin' && (
          <>
            <path d="M26 70c-4-32 12-48 34-48s39 16 34 49c-5-12-9-18-18-25-9 10-24 16-50 24Z" fill={primary} />
            <path d="M33 64c6-19 16-28 27-28s21 8 27 27c-7-8-14-11-27-11s-20 4-27 12Z" fill={`url(#${uid}-hair)`} />
            <path d="M45 74c3 4 7 5 15 5s12-1 15-5c2 8-3 15-15 15s-17-7-15-15Z" fill="#f4f7f5" opacity="0.95" />
            <path d="M47 65c3-2 6-2 9 0M64 65c3-2 6-2 9 0" stroke={background} strokeWidth="2.6" strokeLinecap="round" fill="none" />
            <path d="M55 79c3 1 7 1 10 0" stroke="#9c5a4a" strokeWidth="2" strokeLinecap="round" fill="none" />
            <path d="M30 98c5-9 13-14 22-15M90 98c-5-9-13-14-22-15" stroke={accent} strokeWidth="3" strokeLinecap="round" fill="none" opacity="0.9" />
          </>
        )}

        {mentor.id === 'rin' && (
          <>
            <path d="M31 58c-4-24 10-40 30-40 18 0 30 12 28 38-6-9-11-14-19-18-9 9-23 15-39 20Z" fill={`url(#${uid}-hair)`} />
            <path d="M50 16c1-8 5-12 11-14-2 5-1 9 2 13 3-4 7-6 12-6-5 4-8 9-7 15Z" fill={glow} />
            <path d="M41 58l11 3M79 58l-11 3" stroke={background} strokeWidth="3.4" strokeLinecap="round" />
            <circle cx="50" cy="65" r="3.6" fill={background} />
            <circle cx="70" cy="65" r="3.6" fill={background} />
            <circle cx="51" cy="63.8" r="1.2" fill="#ffffff" />
            <circle cx="71" cy="63.8" r="1.2" fill="#ffffff" />
            <path d="M51 74c5 4 13 4 18-1" stroke="#9c5a4a" strokeWidth="2.6" strokeLinecap="round" fill="none" />
            <path d="M40 96c12 6 28 6 40 0l4 10H36Z" fill={accent} />
            <path d="M60 100v-8" stroke={primary} strokeWidth="2.4" strokeLinecap="round" />
          </>
        )}
      </g>
    </svg>
  );
}
