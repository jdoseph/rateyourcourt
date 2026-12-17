import React, { useCallback, useEffect, useRef, useState } from 'react';
import './Toast.css';

const ICONS = { success: '✓', error: '✕', warning: '⚠', info: 'ℹ' };
const EXIT_MS = 200;

// position: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left' | 'static' (inside a stack).
export default function Toast({ show = true, onHide, message, type = 'success', duration = 4000, position = 'bottom-right' }) {
  const [exiting, setExiting] = useState(false);
  const onHideRef = useRef(onHide);
  const exitTimer = useRef(null);

  useEffect(() => {
    onHideRef.current = onHide;
  }, [onHide]);

  const close = useCallback(() => {
    if (exitTimer.current) return;
    setExiting(true);
    exitTimer.current = setTimeout(() => {
      exitTimer.current = null;
      setExiting(false);
      onHideRef.current?.();
    }, EXIT_MS);
  }, []);

  useEffect(() => {
    if (!show || !duration) return undefined;
    const timer = setTimeout(close, duration);
    return () => clearTimeout(timer);
  }, [show, duration, message, close]);

  useEffect(() => () => clearTimeout(exitTimer.current), []);

  if (!show) return null;

  const isError = type === 'error';
  return (
    <div
      className={`ryc-toast ryc-toast--${type} ryc-toast--${position}${exiting ? ' is-exiting' : ''}`}
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
      aria-atomic="true"
    >
      <span className="ryc-toast__icon" aria-hidden="true">{ICONS[type] || ICONS.info}</span>
      <span className="ryc-toast__message">{message}</span>
      <button type="button" className="ryc-toast__close" onClick={close} aria-label="Dismiss notification">
        <span aria-hidden="true">×</span>
      </button>
    </div>
  );
}
