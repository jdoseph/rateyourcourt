import React from 'react';
import './Profile.css';

export function avatarBackground(colors) {
  return colors?.start && colors?.end
    ? `linear-gradient(135deg, ${colors.start} 0%, ${colors.end} 100%)`
    : undefined;
}

// Decorative: the username is always shown next to it.
export default function Avatar({ username, colors, size = 40 }) {
  return (
    <span
      className="pf-avatar"
      aria-hidden="true"
      style={{ '--pf-avatar-size': `${size}px`, background: avatarBackground(colors) }}
    >
      {username?.charAt(0).toUpperCase() || '?'}
    </span>
  );
}
