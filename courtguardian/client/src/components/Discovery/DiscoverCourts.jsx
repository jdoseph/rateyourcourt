import React, { useState } from 'react';
import { apiFetch } from '../../api';
import { ALLOWED_SPORTS } from '../../constants';
import { useToast } from '../../context/ToastContext';
import { StateBlock } from '../ui';
import useLocationInput from './useLocationInput';
import LocationFields from './LocationFields';
import CourtResults from './CourtResults';
import './Discovery.css';

/** Admin-only: pull courts from Google Places into the database. Used by the admin panel and the homepage discovery box. */
export default function DiscoverCourts() {
  const { showSuccess, showError, showInfo } = useToast();
  const location = useLocationInput({ onError: showError, onLocated: () => showSuccess('Location detected.') });
  const [sportType, setSportType] = useState(ALLOWED_SPORTS[0]);
  const [radius, setRadius] = useState(5000);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState(null);

  const canSubmit = !loading && (location.address.trim() || location.coords.latitude !== null);

  const discover = async () => {
    if (!canSubmit) return;
    setLoading(true);
    setResults(null);
    setError(null);
    try {
      const { latitude, longitude } = await location.resolveCoords();
      const data = await apiFetch('/discovery/admin/discover', {
        method: 'POST',
        body: { latitude, longitude, radius, sportType },
      });
      setResults(data);
      if (data?.fromCache) {
        showInfo('This area was searched in the last 24 hours, showing saved courts.');
      } else {
        showSuccess(`Discovered ${data?.stats?.new ?? 0} new courts, ${data?.stats?.total ?? data?.courts?.length ?? 0} found.`);
      }
    } catch (err) {
      setError(err.message || 'Discovery failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="disc">
      <p className="disc-note" role="note">
        Admin tool. This searches Google Places and adds new courts to the database.
      </p>
      <form className="disc-form" onSubmit={(e) => { e.preventDefault(); discover(); }}>
        <LocationFields
          location={location}
          sportType={sportType}
          onSportChange={setSportType}
          radius={radius}
          onRadiusChange={setRadius}
        />
        <button type="submit" className="ryc-btn" disabled={!canSubmit}>
          {loading ? 'Discovering…' : `Discover ${sportType} courts`}
        </button>
      </form>
      {error && (
        <StateBlock
          variant="error"
          headingLevel={3}
          title="Could not discover courts"
          message={error}
          action={<button type="button" className="ryc-btn ryc-btn--ghost" onClick={discover}>Try again</button>}
        />
      )}
      {results && <CourtResults title="Discovery results" results={results} />}
    </div>
  );
}
