import React, { useId, useState } from 'react';
import { apiFetch } from '../../api';
import { ALLOWED_SPORTS } from '../../constants';
import { useToast } from '../../context/ToastContext';

const EMPTY = { name: '', address: '', sportType: ALLOWED_SPORTS[0], latitude: '', longitude: '', description: '', contactInfo: '' };

/** Logged-in users suggest a court; moderators review it in the admin panel. */
export default function SuggestCourt() {
  const id = useId();
  const { showSuccess, showError } = useToast();
  const [form, setForm] = useState(EMPTY);
  const [submitting, setSubmitting] = useState(false);

  const field = (key) => ({
    id: `${id}-${key}`,
    value: form[key],
    onChange: (e) => setForm((f) => ({ ...f, [key]: e.target.value })),
  });

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.address.trim()) return;
    setSubmitting(true);
    try {
      await apiFetch('/courts/suggest', {
        method: 'POST',
        body: {
          ...form,
          latitude: form.latitude === '' ? null : Number(form.latitude),
          longitude: form.longitude === '' ? null : Number(form.longitude),
        },
      });
      showSuccess('Court suggestion submitted. A moderator will review it soon.');
      setForm(EMPTY);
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
        <input type="text" className="ryc-input" placeholder="Full address including city and state" required maxLength={500} {...field('address')} />
      </div>
      <div className="ryc-field">
        <label className="ryc-label" htmlFor={`${id}-sportType`}>Sport</label>
        <select className="ryc-input" {...field('sportType')}>
          {ALLOWED_SPORTS.map((sport) => <option key={sport} value={sport}>{sport}</option>)}
        </select>
      </div>
      <fieldset className="disc-grid">
        <legend className="ryc-label">Location (optional)</legend>
        <div className="ryc-field">
          <label className="ryc-label" htmlFor={`${id}-latitude`}>Latitude</label>
          <input type="number" step="any" min={-90} max={90} className="ryc-input" {...field('latitude')} />
        </div>
        <div className="ryc-field">
          <label className="ryc-label" htmlFor={`${id}-longitude`}>Longitude</label>
          <input type="number" step="any" min={-180} max={180} className="ryc-input" {...field('longitude')} />
        </div>
      </fieldset>
      <div className="ryc-field">
        <label className="ryc-label" htmlFor={`${id}-description`}>Description (optional)</label>
        <textarea className="ryc-input" rows={3} placeholder="Anything that helps us find and describe the court" {...field('description')} />
      </div>
      <div className="ryc-field">
        <label className="ryc-label" htmlFor={`${id}-contactInfo`}>Contact info (optional)</label>
        <input type="text" className="ryc-input" placeholder="Phone number or website" {...field('contactInfo')} />
      </div>
      <button type="submit" className="ryc-btn ryc-btn--primary" disabled={submitting || !form.name.trim() || !form.address.trim()}>
        {submitting ? 'Submitting…' : 'Submit suggestion'}
      </button>
    </form>
  );
}
