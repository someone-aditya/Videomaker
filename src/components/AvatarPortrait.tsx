import type { CustomAvatar } from '../types/studio';

interface AvatarPortraitProps {
  avatar: CustomAvatar;
  size?: number;
  className?: string;
}

export function AvatarPortrait({ avatar, size = 120, className = '' }: AvatarPortraitProps) {
  const { appearance, style } = avatar;
  const isStickman = style === 'stickman';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      className={className}
      role="img"
      aria-label={`${avatar.name} avatar portrait`}
    >
      <defs>
        <linearGradient id={`bg-${avatar.id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={appearance.backdropColor || '#18181b'} />
          <stop offset="100%" stopColor="#09090b" />
        </linearGradient>
      </defs>

      <rect width="200" height="200" rx="28" fill={`url(#bg-${avatar.id})`} />
      <circle
        cx="165"
        cy="38"
        r="34"
        fill={appearance.accentColor || '#f59e0b'}
        opacity="0.16"
      />

      {isStickman ? (
        <g stroke="#18181b" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
          <rect x="0" y="0" width="200" height="200" rx="28" fill="#f5f2eb" />
          <line x1="100" y1="115" x2="100" y2="180" />
          <line x1="100" y1="138" x2="62" y2="164" />
          <line x1="100" y1="138" x2="142" y2="122" />
          <circle cx="100" cy="78" r="32" fill={appearance.accentColor || '#f59e0b'} />
          <circle cx="90" cy="74" r="3" fill="#18181b" stroke="none" />
          <circle cx="112" cy="74" r="3" fill="#18181b" stroke="none" />
          <path d="M88 88 Q100 98 112 88" fill="none" strokeWidth="4" />
        </g>
      ) : (
        <g>
          {/* Shoulders / Outfit */}
          <path
            d="M36 200 C38 148 64 134 100 134 C136 134 162 148 164 200 Z"
            fill={appearance.outfitColor || '#27272a'}
          />
          {appearance.outfitStyle === 'blazer' && (
            <path d="M82 136 L100 174 L118 136 Z" fill="#f4f4f5" opacity="0.9" />
          )}
          {/* Neck */}
          <rect
            x="87"
            y="112"
            width="26"
            height="28"
            rx="10"
            fill={appearance.skinTone || '#d99b78'}
          />
          {/* Hair back */}
          {appearance.hairStyle === 'curly' && (
            <g fill={appearance.hairColor || '#1c1917'}>
              <circle cx="64" cy="76" r="24" />
              <circle cx="136" cy="76" r="24" />
              <circle cx="72" cy="52" r="24" />
              <circle cx="128" cy="52" r="24" />
              <circle cx="100" cy="44" r="26" />
            </g>
          )}
          {appearance.hairStyle === 'bob' && (
            <path
              d="M54 88 C54 44 146 44 146 88 L148 124 L52 124 Z"
              fill={appearance.hairColor || '#1c1917'}
            />
          )}
          {/* Face */}
          <ellipse
            cx="100"
            cy="84"
            rx="38"
            ry="44"
            fill={appearance.skinTone || '#d99b78'}
          />
          {/* Hair front */}
          {appearance.hairStyle === 'short' && (
            <path
              d="M62 76 C62 38 138 38 138 76 C126 58 74 58 62 76 Z"
              fill={appearance.hairColor || '#1c1917'}
            />
          )}
          {appearance.hairStyle === 'swept' && (
            <path
              d="M60 80 C58 34 140 30 140 74 C122 50 84 48 60 80 Z"
              fill={appearance.hairColor || '#1c1917'}
            />
          )}
          {appearance.hairStyle === 'spiky' && (
            <path
              d="M62 72 L72 40 L90 54 L104 34 L120 52 L136 42 L138 74 C118 58 82 58 62 72 Z"
              fill={appearance.hairColor || '#1c1917'}
            />
          )}
          {/* Eyes & Brows */}
          <circle cx="84" cy="82" r="4.2" fill="#18181b" />
          <circle cx="116" cy="82" r="4.2" fill="#18181b" />
          <path
            d="M75 72 Q84 68 92 72 M108 72 Q116 68 125 72"
            stroke="#18181b"
            strokeWidth="2.5"
            fill="none"
            strokeLinecap="round"
          />
          {/* Eyewear */}
          {appearance.eyewear === 'round' && (
            <g stroke="#e4e4e7" strokeWidth="2.4" fill="none">
              <circle cx="84" cy="82" r="11" />
              <circle cx="116" cy="82" r="11" />
              <line x1="95" y1="82" x2="105" y2="82" />
            </g>
          )}
          {appearance.eyewear === 'square' && (
            <g stroke="#e4e4e7" strokeWidth="2.4" fill="none">
              <rect x="71" y="72" width="26" height="19" rx="4" />
              <rect x="103" y="72" width="26" height="19" rx="4" />
              <line x1="97" y1="81" x2="103" y2="81" />
            </g>
          )}
          {appearance.eyewear === 'shades' && (
            <g fill="#09090b" stroke="#f59e0b" strokeWidth="2">
              <rect x="70" y="72" width="27" height="19" rx="5" />
              <rect x="103" y="72" width="27" height="19" rx="5" />
              <line x1="97" y1="80" x2="103" y2="80" />
            </g>
          )}
          {/* Expression */}
          {appearance.expression === 'energetic' ? (
            <path d="M86 101 Q100 116 114 101 Z" fill="#ffffff" stroke="#18181b" strokeWidth="2" />
          ) : (
            <path
              d="M87 103 Q100 112 113 103"
              stroke="#18181b"
              strokeWidth="3"
              fill="none"
              strokeLinecap="round"
            />
          )}
          {/* Studio Mic */}
          {appearance.studioMic && (
            <g>
              <line x1="176" y1="128" x2="144" y2="118" stroke="#52525b" strokeWidth="4" />
              <rect x="128" y="106" width="22" height="13" rx="6" fill="#27272a" stroke="#71717a" strokeWidth="1.5" />
            </g>
          )}
        </g>
      )}
    </svg>
  );
}
