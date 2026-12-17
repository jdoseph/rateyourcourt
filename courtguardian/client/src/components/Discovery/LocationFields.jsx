import React, { useId } from 'react';
import { ALLOWED_SPORTS } from '../../constants';

const RADII = [1000, 2000, 5000, 10000, 20000];

/** Address (with current-location button), sport and radius inputs shared by search and discovery. */
export default function LocationFields({ location, sportType, onSportChange, radius, onRadiusChange }) {
  const id = useId();
  const { address, setAddress, coords, locating, locateMe } = location;

  return (
    <>
      <div className="ryc-field">
        <label className="ryc-label" htmlFor={`${id}-address`}>Address</label>
        <div className="disc-address-row">
          <input
            id={`${id}-address`}
            type="text"
            className="ryc-input"
            placeholder="City, state, or full address (e.g. San Francisco, CA)"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            autoComplete="street-address"
          />
          <button type="button" className="ryc-btn ryc-btn--secondary" onClick={locateMe} disabled={locating}>
            <i className="bi bi-geo-alt" aria-hidden="true" />
            {locating ? 'Getting location…' : 'Use current location'}
          </button>
        </div>
        {coords.latitude !== null && (
          <span className="ryc-field__help">
            Coordinates: {coords.latitude.toFixed(4)}, {coords.longitude.toFixed(4)}
          </span>
        )}
      </div>

      <div className="disc-grid">
        <div className="ryc-field">
          <label className="ryc-label" htmlFor={`${id}-sport`}>Sport</label>
          <select id={`${id}-sport`} className="ryc-input" value={sportType} onChange={(e) => onSportChange(e.target.value)}>
            {ALLOWED_SPORTS.map((sport) => <option key={sport} value={sport}>{sport}</option>)}
          </select>
        </div>
        <div className="ryc-field">
          <label className="ryc-label" htmlFor={`${id}-radius`}>Search radius</label>
          <select id={`${id}-radius`} className="ryc-input" value={radius} onChange={(e) => onRadiusChange(Number(e.target.value))}>
            {RADII.map((m) => <option key={m} value={m}>{m / 1000} km</option>)}
          </select>
        </div>
      </div>
    </>
  );
}
