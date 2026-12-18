import React, { useCallback, useEffect, useRef, useState } from 'react';
import Fuzz from '../ui/Fuzz';
import './Toast.css';

const EXIT_MS = 160;

// Rendered by ToastProvider inside its live regions, so it carries no role of its own.
// Hovering or focusing it pauses the timer, so people can finish reading.
export default function Toast({ message, detail, type = 'success', duration = 3500, onHide }) {
  const [exiting, setExiting] = useState(false);
  const [paused, setPaused] = useState(false);
  const onHideRef = useRef(onHide);
  const exitTimer = useRef(null);

  useEffect(() => { onHideRef.current = onHide; }, [onHide]);

  const close = useCallback(() => {
    if (exitTimer.current) return;
    setExiting(true);
    exitTimer.current = setTimeout(() => onHideRef.current?.(), EXIT_MS);
  }, []);

  useEffect(() => {
    if (paused || !duration) return undefined;
    const timer = setTimeout(close, duration);
    return () => clearTimeout(timer);
  }, [paused, duration, close]);

  useEffect(() => () => clearTimeout(exitTimer.current), []);

  return (
    <div
      className={`ryc-toast ryc-toast--${type}${exiting ? ' is-exiting' : ''}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {type === 'success'
        ? <Fuzz variant="mark" size={24} className="ryc-toast__fuzz" />
        : <span className="ryc-toast__dot" aria-hidden="true" />}
      <p className="ryc-toast__text">
        <span className="ryc-toast__message">{message}</span>
        {detail && <span className="ryc-toast__detail">{detail}</span>}
      </p>
      <button type="button" className="ryc-toast__close" onClick={close} aria-label="Dismiss">
        <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" focusable="false">
          <path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}
