import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import Toast from '../components/Toast/Toast';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(0);

  const remove = useCallback((id) => setToasts((list) => list.filter((t) => t.id !== id)), []);

  const value = useMemo(() => {
    const show = (type) => (message) => {
      nextId.current += 1;
      const id = nextId.current;
      setToasts((list) => [...list.slice(-3), { id, type, message }]);
    };
    return { showSuccess: show('success'), showError: show('error'), showInfo: show('info') };
  }, []);

  const renderToast = (t) => (
    <Toast
      key={t.id}
      message={t.message}
      type={t.type}
      duration={t.type === 'error' ? 6000 : 4000}
      position="static"
      onHide={() => remove(t.id)}
    />
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      {/* Persistent live regions: screen readers announce text added to them, not regions mounted with their text. */}
      <div className="ryc-dock">
        <div className="ryc-toast-stack" role="status" aria-live="polite">
          {toasts.filter((t) => t.type !== 'error').map(renderToast)}
        </div>
        <div className="ryc-toast-stack" role="alert">
          {toasts.filter((t) => t.type === 'error').map(renderToast)}
        </div>
        <div id="ryc-dock-slot" className="ryc-dock__slot" />
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}
