import React, { useState } from 'react';
import { apiFetch, setToken } from '../../api';
import { useToast } from '../../context/ToastContext';

/** Settings: download my data, and log out every other session. */
export default function AccountData() {
  const { showSuccess, showError } = useToast();
  const [busy, setBusy] = useState(null); // 'export' | 'logout' | null

  const downloadData = async () => {
    setBusy('export');
    try {
      const data = await apiFetch('/users/export');
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `rate-your-court-data-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000); // revoking synchronously can cancel the download in some browsers
    } catch {
      showError('Could not export your data. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  const logoutAll = async () => {
    setBusy('logout');
    try {
      const result = await apiFetch('/users/logout-all', { method: 'POST' });
      // Every older token is now revoked, so this session continues on the new one.
      setToken(result.token);
      showSuccess('Logged out of all other devices.');
    } catch {
      showError('Could not log out other devices. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <section className="ryc-card pf-subsection" aria-labelledby="pf-data-title">
        <h2 id="pf-data-title" className="pf-subsection__title">Your data</h2>
        <p className="ryc-meta pf-help">A JSON file with your profile, settings, reviews, saved courts, suggestions and verifications.</p>
        <div className="pf-actions">
          <button type="button" className="ryc-btn ryc-btn--ghost" onClick={downloadData} disabled={busy !== null}>
            {busy === 'export' ? 'Preparing…' : 'Download my data'}
          </button>
        </div>
      </section>

      <section className="ryc-card pf-subsection" aria-labelledby="pf-sessions-title">
        <h2 id="pf-sessions-title" className="pf-subsection__title">Sessions</h2>
        <p className="ryc-meta pf-help">Signs you out everywhere else. This device stays signed in.</p>
        <div className="pf-actions">
          <button type="button" className="ryc-btn ryc-btn--ghost" onClick={logoutAll} disabled={busy !== null}>
            {busy === 'logout' ? 'Logging out…' : 'Log out of all devices'}
          </button>
        </div>
      </section>
    </>
  );
}
