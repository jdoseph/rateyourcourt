import React, { useId, useState } from 'react';
import { apiFetch } from '../../api';
import { ALLOWED_SPORTS } from '../../constants';
import { useToast } from '../../context/ToastContext';
import useLocationInput from './useLocationInput';
import LocationFields from './LocationFields';
import CourtResults from './CourtResults';

/** Search courts already in the database around an address or the current location. */
export default function SearchCourts() {
  const id = useId();
  const { showError, showSuccess } = useToast();
  const location = useLocationInput({ onError: showError, onLocated: () => showSuccess('Location detected.') });
  const [sportType, setSportType] = useState(ALLOWED_SPORTS[0]);
  const [radius, setRadius] = useState(5000);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);

  const search = async (e) => {
    e.preventDefault();
    if (!location.address.trim() && location.coords.latitude === null) return;
    setLoading(true);
    setResults(null);
    try {
      const { latitude, longitude } = await location.resolveCoords();
      const params = new URLSearchParams({ latitude, longitude, radius, sportType });
      if (searchTerm.trim()) params.set('searchTerm', searchTerm.trim());
      setResults(await apiFetch(`/courts/search?${params}`, { auth: false }));
    } catch (err) {
      showError(err.message || 'Failed to search courts');
    } finally {
      setLoading(false);
    }
  };

  const canSubmit = !loading && (location.address.trim() || location.coords.latitude !== null);

  return (
    <div className="disc">
      <form className="disc-form" role="search" onSubmit={search}>
        <LocationFields
          location={location}
          sportType={sportType}
          onSportChange={setSportType}
          radius={radius}
          onRadiusChange={setRadius}
        />
        <div className="ryc-field">
          <label className="ryc-label" htmlFor={`${id}-term`}>Court name or address (optional)</label>
          <input
            id={`${id}-term`}
            type="search"
            className="ryc-input"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <button type="submit" className="ryc-btn ryc-btn--primary" disabled={!canSubmit}>
          {loading ? 'Searching…' : `Search ${sportType} courts`}
        </button>
      </form>
      {results && <CourtResults title="Search results" results={results} />}
    </div>
  );
}
