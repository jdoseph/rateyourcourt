import React, { useId } from 'react';
import './Fuzz.css';

// Fuzz, the Rate Your Court mascot: a leaning tennis-ball bean (ported from the Claude Design canvas Fuzz.dc.html).
// mood: happy | cheer | wink | thinking | sad | sleepy. variant 'mark' = body only, static by default, redrawn for <=40px and <=20px.
// ball recolours it; every gradient derives from it. The old band prop is no longer drawn (extra props are ignored). Decorative (aria-hidden) unless a title is given.
export const FUZZ_MOODS = ['happy', 'cheer', 'wink', 'thinking', 'sad', 'sleepy'];

const BEAN = 'M94 198 C 58 199, 39 184, 42 158 C 44 140, 56 130, 57 110 C 58 74, 82 46, 116 47 C 150 48, 168 80, 165 122 C 162 168, 136 197, 94 198 Z';
const SLUMP = 'M96 198 C 56 199, 37 186, 41 164 C 44 148, 60 142, 64 124 C 70 94, 96 74, 130 80 C 160 86, 172 112, 168 142 C 163 178, 138 197, 96 198 Z';
const MARK = 'M95 186 C 52 187, 31 168, 35 140 C 38 120, 50 112, 52 94 C 54 58, 82 32, 119 34 C 158 36, 177 70, 173 112 C 169 158, 141 185, 95 186 Z';
const POSE = {
  cheer: 'translate(100 198) translate(0 -14) scale(0.9 1.12) translate(-100 -198)',
  sad: 'translate(100 198) scale(1.06 0.96) translate(-100 -198)',
  thinking: 'rotate(-9 96 198)',
  wink: 'rotate(7 104 198) translate(100 198) scale(1.04 0.97) translate(-100 -198)',
  sleepy: 'rotate(15 140 196)',
};
const BOB = { cheer: 'fz-hop', sleepy: 'fz-breathe', sad: 'fz-droop', happy: 'fz-sway' };

const rgb = (h) => [0, 2, 4].map((i) => parseInt(h.replace('#', '').substr(i, 2), 16));
const hex = (c) => `#${c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
const mix = (a, b, t) => { const y = rgb(b); return hex(rgb(a).map((v, i) => v * (1 - t) + y[i] * t)); };
// clay shade: tint the colour through warm amber light (per channel), so shadows stay warm, never grey
const tint = (a, k) => hex(rgb(a).map((v, i) => v * k[i]));

export default function Fuzz({
  mood = 'happy', size = 120, ball = '#DCEB3E', variant = 'full', animate, title, className = '',
}) {
  const id = useId().replace(/:/g, '');
  const mark = variant === 'mark';
  const m = mark ? 'mark' : mood;
  const ink = ball.toLowerCase() === '#111312';
  const tiny = mark && size <= 20;
  const small = mark && size <= 40;
  const px = 160 / size; // viewBox units per screen pixel for the mark
  const eyeR = tiny ? 0.75 * px : small ? 1.25 * px : 0;
  const look = m === 'thinking' ? [3, -5] : m === 'sad' ? [-1, 3] : [0, 0];
  const dots = ['happy', 'thinking', 'sad', 'mark'].includes(m);
  const is = (x) => m === x;
  const sad = is('sad');
  const shade = ink ? '#0A0908' : tint(ball, [0.98, 0.82, 0.74]);
  const c = {
    hi: ink ? '#565550' : mix(ball, '#FFFBE6', 0.6),
    lit: ink ? '#2E2D2A' : mix(ball, '#FFF4C4', 0.25),
    shade,
    bounce: ink ? '#1C1A17' : mix(shade, ball, 0.3),
    deep: ink ? '#000000' : tint(ball, [0.78, 0.6, 0.5]),
    rim: ink ? '#6E6A62' : mix(ball, '#FFFBEA', 0.6),
    cast: ink ? '#000000' : tint(ball, [0.42, 0.3, 0.22]),
    seam: ink ? '#8C877C' : mix(mix(mix(ball, '#F6F1DC', 0.8), '#EDE8D8', 0.25), '#FFFFFF', tiny ? 0.5 : 0),
    groove: ink ? '#000000' : tint(ball, [0.7, 0.52, 0.42]),
    blush: ink ? '#FF7A93' : '#FF7F6E',
    ink: ink ? '#EEEAE0' : '#2A1E14',
    catch: ink ? '#111312' : '#FFFFFF',
  };
  const body = mark ? MARK : sad ? SLUMP : BEAN;
  const seamL = tiny ? 'M40 152 C 96 140, 112 86, 86 30' : mark ? 'M28 152 C 92 142, 114 76, 78 26' : sad ? 'M30 178 C 92 166, 116 112, 88 66' : 'M32 172 C 94 160, 116 96, 80 42';
  const seamR = mark ? 'M134 22 C 136 50, 156 70, 184 70' : sad ? 'M146 70 C 146 94, 162 108, 184 110' : 'M132 36 C 134 64, 154 82, 180 84';
  const seamW = tiny ? 1.5 * px : small ? 1.6 * px : 8.25;
  const grooveW = mark ? 15 : 12;
  const grooveA = ink ? 0.6 : 0.4;
  const spec = [!mark && sad ? 96 : 86, mark ? 58 : sad ? 100 : 70];
  // small marks: eye centres sit on pixel centres at 16px and 32px (viewBox origin 24 28)
  const L = { x: small ? 109 : 107 + look[0], y: small ? 145 : 145.5 + look[1], rx: eyeR || 6.2, ry: eyeR || 7.4 };
  const R = { x: small ? 129 : 127.5 + look[0], y: tiny ? 145 : small ? 144 : 143.5 + look[1], rx: eyeR || 4.7, ry: eyeR || 5.7 };
  const anim = animate ?? !mark;
  const u = (name) => `url(#fz-${name}-${id})`;
  const a11y = title ? { role: 'img', 'aria-label': title } : { 'aria-hidden': true, focusable: 'false' };

  return (
    <svg
      viewBox={mark ? '24 28 160 160' : '0 0 200 220'}
      width={size}
      height={mark ? size : Math.round(size * 1.1)}
      className={`fz${anim ? ' fz-anim' : ''}${className ? ` ${className}` : ''}`}
      data-mood={m}
      {...a11y}
    >
      <defs>
        <radialGradient id={`fz-body-${id}`} gradientUnits="userSpaceOnUse" cx="84" cy="78" r="136">
          <stop offset="0" stopColor={c.hi} />
          <stop offset="0.3" stopColor={c.lit} />
          <stop offset="0.56" stopColor={ball} />
          <stop offset="0.84" stopColor={c.shade} />
          <stop offset="1" stopColor={c.bounce} />
        </radialGradient>
        <linearGradient id={`fz-ao-${id}`} gradientUnits="userSpaceOnUse" x1="0" y1="120" x2="0" y2="200">
          <stop offset="0.45" stopColor={c.deep} stopOpacity="0" />
          <stop offset="1" stopColor={c.deep} stopOpacity={ink ? 0.6 : 0.32} />
        </linearGradient>
        <linearGradient id={`fz-rim-${id}`} gradientUnits="userSpaceOnUse" x1="100" y1="60" x2="172" y2="110">
          <stop offset="0.45" stopColor={c.rim} stopOpacity="0" />
          <stop offset="1" stopColor={c.rim} stopOpacity="0.9" />
        </linearGradient>
        <radialGradient id={`fz-cast-${id}`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={c.cast} stopOpacity="0.4" />
          <stop offset="0.6" stopColor={c.cast} stopOpacity="0.14" />
          <stop offset="1" stopColor={c.cast} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`fz-spec-${id}`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={c.hi} stopOpacity={ink ? 0.12 : 0.4} />
          <stop offset="1" stopColor={c.hi} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`fz-blush-${id}`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={c.blush} stopOpacity="0.35" />
          <stop offset="1" stopColor={c.blush} stopOpacity="0" />
        </radialGradient>
        <filter id={`fz-blur-${id}`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4" /></filter>
        <filter id={`fz-soft-${id}`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.6" /></filter>
        <clipPath id={`fz-clip-${id}`}><path d={body} /></clipPath>
      </defs>

      {!mark && (
        <ellipse cx="98" cy="202" rx="58" ry="7.5" fill={u('cast')}
          className={`fz-sh ${mood === 'cheer' ? 'fz-sh-hop' : 'fz-sh-bob'}`} />
      )}

      <g className={mark ? undefined : BOB[mood] || 'fz-bob'}>
        <g transform={mark ? undefined : POSE[mood]}>
          <path d={body} fill={u('body')} />
          <g clipPath={u('clip')}>
            <path d={body} fill={u('ao')} />
            {!mark && <path d={body} fill="none" stroke={u('rim')} strokeWidth="18" opacity="0.55" filter={u('blur')} />}
            {!small && (
              <ellipse cx={spec[0]} cy={spec[1]} rx="15" ry="9" transform={`rotate(-32 ${spec[0]} ${spec[1]})`} fill={u('spec')} />
            )}
            <g fill="none" strokeLinecap="round">
              {!tiny && <path d={seamL} stroke={c.groove} strokeWidth={grooveW} opacity={grooveA} transform="translate(2.6 1.2)" filter={u('soft')} />}
              {!tiny && <path d={seamR} stroke={c.groove} strokeWidth={grooveW} opacity={grooveA} transform="translate(-2 2)" filter={u('soft')} />}
              <path d={seamL} stroke={c.seam} strokeWidth={seamW} />
              {!tiny && <path d={seamR} stroke={c.seam} strokeWidth={seamW} />}
            </g>
          </g>

          <g transform={mark ? 'translate(0 -12)' : undefined}>
            {(!mark || size >= 64) && (
              <g>
                <ellipse cx="94" cy="156" rx="11" ry="6.5" fill={u('blush')} />
                <ellipse cx="139" cy="153" rx="10" ry="6" fill={u('blush')} />
              </g>
            )}
            <g fill={c.ink}>
              {(dots || is('wink')) && (
                <g className="fz-eye">
                  <ellipse cx={L.x} cy={L.y} rx={L.rx} ry={L.ry} />
                  {!small && <circle cx={109 + look[0]} cy={142.6 + look[1]} r="1.9" fill={c.catch} />}
                </g>
              )}
              {dots && (
                <g className="fz-eye">
                  <ellipse cx={R.x} cy={R.y} rx={R.rx} ry={R.ry} />
                  {!small && <circle cx={129 + look[0]} cy={141.3 + look[1]} r="1.5" fill={c.catch} />}
                </g>
              )}
            </g>
            <g fill="none" stroke={c.ink} strokeWidth="3.6" strokeLinecap="round">
              {is('cheer') && <path d="M100 144 q7 -8 14 0" />}
              {(is('cheer') || is('wink')) && <path d="M122 142 q5.5 -6.5 11 0" />}
              {is('sleepy') && <path d="M100 144 q7 5 14 0" />}
              {is('sleepy') && <path d="M122 142 q5.5 4 11 0" />}
              {(is('happy') || is('wink') || (is('mark') && !small)) && <path d="M113 153 q3.5 3 7 0" strokeWidth="2.8" />}
              {sad && <path d="M112 157 q4.5 -3.5 9 0" strokeWidth="2.8" />}
              {is('thinking') && <path d="M115 154 q4 1 7 -1.5" strokeWidth="2.8" />}
            </g>
            {is('cheer') && (
              <g>
                <path d="M110 151 q7 11 14 0 z" fill={c.ink} />
                <ellipse cx="117" cy="156.5" rx="3.2" ry="1.7" fill="#FF8E8E" />
              </g>
            )}
            {is('sleepy') && <ellipse cx="117" cy="155" rx="2.2" ry="2.6" fill={c.ink} />}
            {sad && <path d="M137 146 q4 7 0 10 q-4 -3 0 -10 z" fill="#8FD0FF" className="fz-tear" />}
          </g>
        </g>
      </g>

      {is('sleepy') && (
        <g fill={`var(--muted, ${c.ink})`} fontFamily="ui-rounded, system-ui, sans-serif" fontWeight="700" opacity="0.6">
          <text x="176" y="40" fontSize="18" className="fz-z">z</text>
          <text x="188" y="22" fontSize="13" className="fz-z fz-z2">z</text>
        </g>
      )}
    </svg>
  );
}
