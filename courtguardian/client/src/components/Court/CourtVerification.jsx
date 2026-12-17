import React, { useEffect, useState } from 'react';
import { apiFetch } from '../../api';
import { ALLOWED_SPORTS } from '../../constants';
import { useToast } from '../../context/ToastContext';
import {
  fieldLabel, formatLighting, formatOpeningHours, formatSportTypes, isMissingValue,
} from '../../utils/courtFormat';
import './CourtVerification.css';

const ALL_FIELDS = ['surface_type', 'court_count', 'lighting', 'phone_number', 'website_url', 'opening_hours', 'address', 'name', 'sport_types'];
const SURFACES = ['Hard Court', 'Clay', 'Grass', 'Artificial Turf', 'Asphalt', 'Concrete', 'Wood', 'Other'];
const EMPTY_FORM = { field: '', type: 'addition', value: '', notes: '' };

function typeOptions(missing) {
  return missing
    ? [{ value: 'addition', label: 'Add missing information' }]
    : [
      { value: 'confirmation', label: 'Confirm current information is correct' },
      { value: 'correction', label: 'Correct existing information' },
    ];
}

function displayValue(field, value) {
  if (isMissingValue(value)) return 'None';
  if (field === 'sport_types') return formatSportTypes(value);
  if (field === 'lighting') return formatLighting(value);
  if (field === 'opening_hours') return formatOpeningHours(value).join('; ') || 'None';
  return String(value);
}

function ValueInput({ field, value, onChange }) {
  const common = { id: 'verify-value', className: 'form-control', value, required: true, onChange: (e) => onChange(e.target.value) };
  switch (field) {
    case 'lighting':
      return (
        <select {...common} className="form-select">
          <option value="">Select lighting…</option>
          <option value="true">Available</option>
          <option value="false">Not available</option>
        </select>
      );
    case 'surface_type':
      return (
        <select {...common} className="form-select">
          <option value="">Select surface…</option>
          {SURFACES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      );
    case 'sport_types':
      return (
        <select {...common} className="form-select">
          <option value="">Select sport…</option>
          {ALLOWED_SPORTS.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      );
    case 'court_count':
      return <input {...common} type="number" min="1" max="100" inputMode="numeric" placeholder="Number of courts" />;
    case 'opening_hours':
      return <textarea {...common} rows={3} placeholder="e.g. Mon-Fri: 6am-10pm, Sat-Sun: 7am-9pm" />;
    case 'website_url':
      return <input {...common} type="url" placeholder="https://example.com" />;
    case 'phone_number':
      return <input {...common} type="tel" autoComplete="off" placeholder="(555) 123-4567" />;
    default:
      return <input {...common} type="text" placeholder={`Enter ${fieldLabel(field).toLowerCase()}`} />;
  }
}

export default function CourtVerification({ courtId, court, loggedIn, onVerificationSubmitted }) {
  const { showSuccess, showError } = useToast();
  const [data, setData] = useState(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    apiFetch(`/verifications/court/${courtId}`, { signal: controller.signal, auth: false })
      .then(setData)
      .catch(() => {}); // optional section: hidden when it cannot load
    return () => controller.abort();
  }, [courtId]);

  if (!data) return null;

  const missingFields = data.missingFields || [];
  const isMissing = (field) => isMissingValue(court?.[field]);
  const confirming = form.type === 'confirmation';
  const close = () => {
    setOpen(false);
    setForm(EMPTY_FORM);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!loggedIn) {
      showError('Please log in to submit verifications.');
      return;
    }
    if (!form.field || (!confirming && !form.value.trim())) {
      showError('Choose a field and enter a value.');
      return;
    }
    setSubmitting(true);
    try {
      const current = court?.[form.field];
      await apiFetch('/verifications/submit', {
        method: 'POST',
        body: {
          courtId,
          fieldName: form.field,
          oldValue: current,
          newValue: confirming ? current : form.value,
          verificationType: form.type,
          notes: form.notes,
        },
      });
      close();
      showSuccess('Thanks! Your verification was sent for review.');
      apiFetch(`/verifications/court/${courtId}`, { auth: false }).then(setData).catch(() => {});
      onVerificationSubmitted?.();
    } catch (err) {
      showError(err.message || 'Failed to submit verification. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="verify" className="ryc-card court-section verify" aria-labelledby="verify-title">
      <div className="court-section__head">
        <div>
          <h2 id="verify-title" className="court-section__title">Court information</h2>
          <p className="verify__intro">Help keep this court accurate by confirming details or adding what is missing.</p>
        </div>
        {data.needsVerification && (
          <span className="ryc-chip ryc-chip--warn"><i className="bi bi-exclamation-triangle" aria-hidden="true" />Needs verification</span>
        )}
      </div>

      {missingFields.length > 0 && (
        <div className="verify__missing">
          <h3 className="verify__missing-title">Missing information</h3>
          <ul className="verify__chips">
            {missingFields.map((field) => <li key={field} className="ryc-chip ryc-chip--warn">{fieldLabel(field)}</li>)}
          </ul>
        </div>
      )}

      {!open ? (
        loggedIn
          ? <button type="button" className="ryc-btn ryc-btn--primary" onClick={() => setOpen(true)}><i className="bi bi-pencil-square" aria-hidden="true" />Help verify this court</button>
          : <button type="button" className="ryc-btn ryc-btn--secondary" onClick={() => window.dispatchEvent(new CustomEvent('auth:open', { detail: 'login' }))}><i className="bi bi-box-arrow-in-right" aria-hidden="true" />Log in to suggest corrections</button>
      ) : (
        <form className="verify__form" onSubmit={handleSubmit}>
          <div className="ryc-field">
            <label className="ryc-label" htmlFor="verify-field">Field to verify</label>
            <select
              id="verify-field"
              className="form-select"
              required
              value={form.field}
              onChange={(e) => {
                const field = e.target.value;
                setForm({ ...form, field, value: '', type: field ? typeOptions(isMissing(field))[0].value : 'addition' });
              }}
            >
              <option value="">Select a field…</option>
              <optgroup label="Missing information">
                {missingFields.map((field) => <option key={field} value={field}>{fieldLabel(field)} (missing)</option>)}
              </optgroup>
              <optgroup label="Verify existing information">
                {ALL_FIELDS.filter((field) => !missingFields.includes(field)).map((field) => (
                  <option key={field} value={field}>{fieldLabel(field)} (current: {displayValue(field, court?.[field])})</option>
                ))}
              </optgroup>
            </select>
          </div>

          {form.field && (
            <div className="ryc-field">
              <label className="ryc-label" htmlFor="verify-type">What are you doing?</label>
              <select id="verify-type" className="form-select" required value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {typeOptions(isMissing(form.field)).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
          )}

          {form.field && !confirming && (
            <div className="ryc-field">
              <label className="ryc-label" htmlFor="verify-value">{isMissing(form.field) ? 'Value to add' : 'Correct value'}</label>
              <ValueInput field={form.field} value={form.value} onChange={(value) => setForm({ ...form, value })} />
            </div>
          )}

          <div className="ryc-field">
            <label className="ryc-label" htmlFor="verify-notes">Notes (optional)</label>
            <textarea
              id="verify-notes"
              className="form-control"
              rows={2}
              maxLength={1000}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Where did you see this? Any context helps moderators."
            />
          </div>

          <div className="verify__buttons">
            <button type="button" className="ryc-btn ryc-btn--secondary" onClick={close} disabled={submitting}>Cancel</button>
            <button type="submit" className="ryc-btn ryc-btn--primary" disabled={submitting || !form.field} aria-busy={submitting}>
              {submitting && <span className="spinner-border spinner-border-sm" aria-hidden="true" />}
              {submitting ? 'Submitting…' : 'Submit verification'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
