import React from 'react';

const ICONS = { empty: 'bi-search', error: 'bi-exclamation-triangle' };

// variant: 'loading' | 'empty' | 'error'; action: any node (usually a button or Link).
export default function StateBlock({ variant = 'empty', title, message, action }) {
  const role = variant === 'error' ? 'alert' : variant === 'loading' ? 'status' : undefined;
  return (
    <div className={`ryc-state ryc-state--${variant}`} role={role}>
      {variant === 'loading'
        ? <span className="spinner-border text-primary" aria-hidden="true" />
        : <i className={`bi ${ICONS[variant] || ICONS.empty} ryc-state__icon`} aria-hidden="true" />}
      {title && <h2 className="ryc-state__title">{title}</h2>}
      {message && <p className="ryc-state__message">{message}</p>}
      {variant === 'loading' && !title && !message && <span className="visually-hidden">Loading…</span>}
      {action && <div className="ryc-state__action">{action}</div>}
    </div>
  );
}
