import React from 'react';
import Fuzz from './Fuzz';

const MOOD = { empty: 'sleepy', error: 'sad', loading: 'thinking' };

// variant: 'loading' | 'empty' | 'error'; action: any node (usually a button or Link).
// headingLevel: 1 for a full-page state that is the page's only heading, else 2 (default).
// fuzz: a Fuzz mood to override the variant's default, or false to hide the mascot.
export default function StateBlock({ variant = 'empty', title, message, action, headingLevel = 2, fuzz }) {
  const role = variant === 'error' ? 'alert' : variant === 'loading' ? 'status' : undefined;
  const Heading = `h${headingLevel}`;
  const mood = fuzz === undefined ? MOOD[variant] : fuzz;
  return (
    <div className={`ryc-state ryc-state--${variant}`} role={role}>
      {mood && <Fuzz mood={mood} size={variant === 'loading' ? 96 : 120} className="ryc-state__fuzz" />}
      {title && <Heading className="ryc-state__title">{title}</Heading>}
      {message && <p className="ryc-state__message">{message}</p>}
      {variant === 'loading' && (
        <>
          {!title && !message && <span className="visually-hidden">Loading…</span>}
          <span className="ryc-state__rows" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <span key={i} className="ryc-skeleton-row">
                <span className="ryc-skeleton ryc-skeleton--title" />
                <span className="ryc-skeleton ryc-skeleton--line ryc-skeleton--short" />
              </span>
            ))}
          </span>
        </>
      )}
      {action && <div className="ryc-state__action">{action}</div>}
    </div>
  );
}
