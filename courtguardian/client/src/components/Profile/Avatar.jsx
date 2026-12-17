import React from 'react';
import './Profile.css';

// Decorative: the username is always shown next to it. Uses the user's first stored colour, flat.
export default function Avatar({ username, colors }) {
  return (
    <span
      className="pf-avatar"
      aria-hidden="true"
      data-custom={colors?.start ? 'true' : undefined}
      style={colors?.start ? { background: colors.start } : undefined}
    >
      {username?.charAt(0).toUpperCase() || '?'}
    </span>
  );
}
