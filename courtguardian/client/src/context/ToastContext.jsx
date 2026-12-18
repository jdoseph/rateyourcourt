import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import Toast from '../components/Toast/Toast';

const ToastContext = createContext(null);
const DURATION = { success: 3500, info: 4500, error: 6500 };

// One toast at a time: a new one replaces the old, so they never pile up.
export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const nextId = useRef(0);

  const dismiss = useCallback(() => setToast(null), []);

  // Logging out clears anything said to the signed-in user (e.g. "Welcome back"). api.logout() fires this
  // event synchronously, so a toast shown right after signing out (e.g. "Account deleted") still appears.
  useEffect(() => {
    window.addEventListener('logout', dismiss);
    return () => window.removeEventListener('logout', dismiss);
  }, [dismiss]);

  const value = useMemo(() => {
    const show = (type) => (message, detail) => {
      nextId.current += 1;
      setToast({ id: nextId.current, type, message, detail });
    };
    return { showSuccess: show('success'), showError: show('error'), showInfo: show('info'), dismiss };
  }, [dismiss]);

  const current = toast && (
    <Toast key={toast.id} {...toast} duration={DURATION[toast.type]} onHide={dismiss} />
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      {/* Persistent live regions: screen readers announce text added to them, not regions mounted with their text. */}
      <div className="ryc-toasts">
        <div role="status" aria-live="polite">{toast?.type !== 'error' && current}</div>
        <div role="alert">{toast?.type === 'error' && current}</div>
      </div>
      <div className="ryc-dock"><div id="ryc-dock-slot" className="ryc-dock__slot" /></div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}
