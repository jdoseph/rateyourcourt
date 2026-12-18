import React, { useId } from 'react';
import './Fuzz.css';

// Fuzz, the Rate Your Court mascot (ported from the Claude Design canvas Fuzz.dc.html).
// mood: happy | cheer | wink | thinking | sad | sleepy. variant 'mark' = head only, static by default.
// Decorative (aria-hidden) unless a title is given.
export const FUZZ_MOODS = ['happy', 'cheer', 'wink', 'thinking', 'sad', 'sleepy'];
const BODY = 'M100 36 C 148 36, 178 76, 180 122 C 182 168, 150 194, 100 194 C 50 194, 18 168, 20 122 C 22 76, 52 36, 100 36 Z';

const mix = (hex, to, t) => {
  const a = hex.replace('#', '');
  const b = to.replace('#', '');
  return `#${[0, 2, 4]
    .map((i) => Math.round(parseInt(a.substr(i, 2), 16) * (1 - t) + parseInt(b.substr(i, 2), 16) * t))
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')}`;
};

export default function Fuzz({
  mood = 'happy', size = 120, ball = '#E3EE76', variant = 'full', band = true, animate, title, className = '',
}) {
  const id = useId().replace(/:/g, '');
  const mark = variant === 'mark';
  const ink = ball.toLowerCase() === '#111312';
  const c = {
    light: ink ? '#4A504C' : mix(ball, '#FFFFFF', 0.7),
    dark: ink ? '#000000' : mix(ball, '#5C6B10', 0.38),
    outline: ink ? '#000000' : mix(ball, '#3B4600', 0.62),
    eye: ink ? '#FFFFFF' : '#1C1B22',
    eyeLight: ink ? '#FFFFFF' : '#454A57',
    eyeRim: ink ? '#BBBBBB' : '#6B7385',
    shine: ink ? '#111312' : '#FFFFFF',
  };
  const look = mood === 'thinking' ? [3, -4] : [0, 0];
  const eyesOpen = mark || ['happy', 'thinking', 'sad', 'wink'].includes(mood);
  const waving = !mark && (mood === 'happy' || mood === 'wink');
  const full = !mark;
  const is = (m) => full && mood === m;
  const sy = 120 + look[1];
  const sy2 = 137 + look[1];
  const anim = animate ?? !mark;
  const bob = mood === 'cheer' ? 'fz-hop' : mood === 'sleepy' ? 'fz-bob-slow' : 'fz-bob';
  const u = (name) => `url(#${name}-${id})`;
  const a11y = title ? { role: 'img', 'aria-label': title } : { 'aria-hidden': true, focusable: 'false' };

  return (
    <svg
      viewBox={mark ? '10 12 180 180' : '0 0 200 220'}
      width={size}
      height={mark ? size : Math.round(size * 1.1)}
      className={`fz${anim ? ' fz-anim' : ''}${className ? ` ${className}` : ''}`}
      data-mood={mark ? 'mark' : mood}
      {...a11y}
    >
      <defs>
        <radialGradient id={`fz-body-${id}`} cx="38%" cy="30%" r="80%">
          <stop offset="0%" stopColor={c.light} />
          <stop offset="55%" stopColor={ball} />
          <stop offset="100%" stopColor={c.dark} />
        </radialGradient>
        <radialGradient id={`fz-limb-${id}`} cx="40%" cy="30%" r="85%">
          <stop offset="0%" stopColor={c.light} />
          <stop offset="100%" stopColor={ball} />
        </radialGradient>
        <radialGradient id={`fz-eye-${id}`} cx="45%" cy="30%" r="75%">
          <stop offset="0%" stopColor={c.eyeLight} />
          <stop offset="100%" stopColor={c.eye} />
        </radialGradient>
        <linearGradient id={`fz-band-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3FAE84" />
          <stop offset="100%" stopColor="#1D6B4F" />
        </linearGradient>
        <filter id={`fz-soft-${id}`} x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="3" /></filter>
        <filter id={`fz-shadow-${id}`} x="-30%" y="-100%" width="160%" height="300%"><feGaussianBlur stdDeviation="4" /></filter>
        <clipPath id={`fz-clip-${id}`}><path d={BODY} /></clipPath>
      </defs>

      {full && (
        <ellipse cx="100" cy="205" rx="56" ry="7" fill="#3A3A20" opacity="0.2" filter={u('fz-shadow')}
          className={mood === 'cheer' ? 'fz-shadow-hop' : 'fz-shadow-bob'} />
      )}

      <g className={bob}>
        {full && (
          <g stroke={c.outline} strokeWidth="3.2" fill={u('fz-limb')}>
            {mood !== 'cheer' && <ellipse cx="21" cy="150" rx="16" ry="10.5" transform="rotate(-28 21 150)" />}
            {mood !== 'cheer' && !waving && <ellipse cx="179" cy="150" rx="16" ry="10.5" transform="rotate(28 179 150)" />}
            {mood === 'cheer' && <g className="fz-wave fz-wave-l"><ellipse cx="20" cy="100" rx="16" ry="10.5" transform="rotate(48 20 100)" /></g>}
            {(mood === 'cheer' || waving) && <g className="fz-wave"><ellipse cx="180" cy="100" rx="16" ry="10.5" transform="rotate(-48 180 100)" /></g>}
            <ellipse cx="76" cy="192" rx="19" ry="10.5" />
            <ellipse cx="124" cy="192" rx="19" ry="10.5" />
          </g>
        )}

        <path d={BODY} fill={u('fz-body')} stroke={c.outline} strokeWidth="3.4" />
        <g clipPath={u('fz-clip')}>
          <ellipse cx="100" cy="200" rx="62" ry="16" fill={c.light} opacity="0.28" filter={u('fz-soft')} />
          {band && (
            <g>
              <path d="M18 96 Q100 62 182 96" fill="none" stroke={u('fz-band')} strokeWidth="10" />
              <path d="M18 93 Q100 59 182 93" fill="none" stroke="#FFFFFF" strokeWidth="2" opacity="0.8" />
            </g>
          )}
        </g>
        <path d="M100 37 c -3 -11 3 -20 13 -19 c 7 1 6 10 -1 10" fill="none" stroke={c.outline} strokeWidth="3.4" strokeLinecap="round" />

        <ellipse cx="68" cy="66" rx="22" ry="12" fill="#FFFFFF" opacity="0.6" filter={u('fz-soft')} transform="rotate(-30 68 66)" />
        <circle cx="58" cy="66" r="3.6" fill="#FFFFFF" opacity="0.95" />

        <ellipse cx="50" cy="152" rx="13" ry="8" fill="#FF8DA1" opacity="0.6" filter={u('fz-soft')} />
        <ellipse cx="150" cy="152" rx="13" ry="8" fill="#FF8DA1" opacity="0.6" filter={u('fz-soft')} />

        {eyesOpen && (
          <g className="fz-eye">
            <ellipse cx="68" cy="128" rx="16" ry="20" fill={u('fz-eye')} />
            <path d="M56 134 q12 12 24 0" fill="none" stroke={c.eyeRim} strokeWidth="2.6" strokeLinecap="round" opacity="0.7" />
            <ellipse cx={62 + look[0]} cy={sy} rx="6" ry="7" fill={c.shine} />
            <circle cx={73 + look[0]} cy={sy2} r="2.8" fill={c.shine} opacity="0.9" />
            {is('sad') && <circle cx="59" cy="138" r="1.8" fill={c.shine} opacity="0.8" />}
          </g>
        )}
        {eyesOpen && (mark || mood !== 'wink') && (
          <g className="fz-eye">
            <ellipse cx="132" cy="128" rx="17" ry="21" fill={u('fz-eye')} />
            <path d="M120 135 q12 12 24 0" fill="none" stroke={c.eyeRim} strokeWidth="2.6" strokeLinecap="round" opacity="0.7" />
            <ellipse cx={126 + look[0]} cy={sy} rx="6.4" ry="7.4" fill={c.shine} />
            <circle cx={138 + look[0]} cy={sy2} r="3" fill={c.shine} opacity="0.9" />
            {is('sad') && <circle cx="123" cy="138" r="1.9" fill={c.shine} opacity="0.8" />}
          </g>
        )}

        <g fill="none" stroke={c.eye} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
          {is('cheer') && <path d="M54 130 q14 -15 28 0" />}
          {(is('cheer') || is('wink')) && <path d="M118 130 q14 -15 28 0" />}
          {is('sleepy') && <path d="M54 128 q14 10 28 0" />}
          {is('sleepy') && <path d="M118 128 q14 10 28 0" />}
          {is('sad') && <path d="M93 153 q4 -4 7 -1 q3 -3 7 1" strokeWidth="3.6" />}
        </g>

        {(mark || is('happy') || is('wink')) && (
          <g>
            <path d="M91 144 q9 13 18 0 q-9 3 -18 0 z" fill="#4A2228" />
            <ellipse cx="100" cy="151" rx="4.6" ry="2.4" fill="#FF8DA1" />
          </g>
        )}
        {is('cheer') && (
          <g>
            <path d="M89 143 q11 18 22 0 q-11 3 -22 0 z" fill="#4A2228" />
            <ellipse cx="100" cy="152" rx="6" ry="3.4" fill="#FF8DA1" />
          </g>
        )}
        {(is('thinking') || is('sleepy')) && <ellipse cx="106" cy="150" rx="3.8" ry="4.4" fill="#4A2228" />}
        {is('sad') && <path d="M152 132 q6 10 0 15 q-6 -5 0 -15 z" fill="#9AD7FF" stroke="#5FB6EE" strokeWidth="1" className="fz-tear" />}

        {is('sleepy') && (
          <g fill={c.eye} fontWeight="600" fontFamily="var(--font-sans, sans-serif)">
            <text x="158" y="48" fontSize="22" className="fz-z">z</text>
            <text x="176" y="30" fontSize="15" className="fz-z fz-z2">z</text>
          </g>
        )}
      </g>
    </svg>
  );
}
