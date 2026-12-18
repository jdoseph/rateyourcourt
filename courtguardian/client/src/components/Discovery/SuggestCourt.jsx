import React, { useId, useState } from 'react';
import { apiFetch } from '../../api';
import { ALLOWED_SPORTS } from '../../constants';
import { useToast } from '../../context/ToastContext';
import useLocationInput from './useLocationInput';

const EMPTY = { name: '', sportType: ALLOWED_SPORTS[0], description: '', contactInfo: '' };

/** Logged-in users suggest a court; moderators review it in the admin panel. */
export default function SuggestCourt() {
  const id = useId();
  const { showSuccess, showError } = useToast();
  const location = useLocationInput({ onError: showError });
  const { address, setAddress, coords, locating, locateMe } = location;
  const [form, setForm] = useState(EMPTY);
  const [submitting, setSubmitting] = useState(false);

  const field = (key) => ({
    id: `${id}-${key}`,
    value: form[key],
    onChange: (e) => setForm((f) => ({ ...f, [key]: e.target.value })),
  });

  const canSubmit = !submitting && !locating && form.name.trim() && address.trim();

  const submit = async (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      // Approval creates a court at these coordinates, so geocode the address when no location was picked.
      const { latitude, longitude } = await location.resolveCoords();
      await apiFetch('/courts/suggest', {
        method: 'POST',
        body: { ...form, address: address.trim(), latitude, longitude },
      });
      showSuccess('Court suggestion submitted. A moderator will review it soon.');
      setForm(EMPTY);
      setAddress('');
    } catch (err) {
      showError(err.message || 'Failed to submit suggestion');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="disc-form" onSubmit={submit}>
      <div className="ryc-field">
        <label className="ryc-label" htmlFor={`${id}-name`}>Court name *</label>
        <input type="text" className="ryc-input" placeholder="e.g. Central Park Tennis Courts" required maxLength={200} {...field('name')} />
      </div>
      <div className="ryc-field">
        <label className="ryc-label" htmlFor={`${id}-address`}>Address *</label>
        <div className="disc-address-row">
          <input
            id={`${id}-address`}
            type="text"
            className="ryc-input"
            placeholder="Full address including city and state"
            required
            maxLength={200}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            autoComplete="street-address"
            aria-describedby={`${id}-coords`}
          />
          <button type="button" className="ryc-btn ryc-btn--ghost" onClick={locateMe} disabled={locating}>
            {locating ? 'Getting location…' : 'Use my location'}
          </button>
        </div>
        <span id={`${id}-coords`} className="ryc-field__help">
          {coords.latitude !== null
            ? <span className="ryc-num">Location: {coords.latitude.toFixed(5)}, {coords.longitude.toFixed(5)}</span>
            : 'At the court? Use your location. Otherwise we look up the address when you submit.'}
        </span>
      </div>
      <div className="ryc-field">
        <label className="ryc-label" htmlFor={`${id}-sportType`}>Sport</label>
        <select className="ryc-input" {...field('sportType')}>
          {ALLOWED_SPORTS.map((sport) => <option key={sport} value={sport}>{sport}</option>)}
        </select>
      </div>
      <div className="ryc-field">
        <label className="ryc-label" htmlFor={`${id}-description`}>Description (optional)</label>
        <textarea className="ryc-input" rows={3} placeholder="Anything that helps us find and describe the court" {...field('description')} />
      </div>
      <div className="ryc-field">
        <label className="ryc-label" htmlFor={`${id}-contactInfo`}>Contact info (optional)</label>
        <input type="text" className="ryc-input" placeholder="Phone number or website" {...field('contactInfo')} />
      </div>
      <button type="submit" className="ryc-btn" disabled={!canSubmit}>
        {submitting ? 'Submitting…' : 'Submit suggestion'}
      </button>
    </form>
  );
}
