import React, { useId, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ALLOWED_SPORTS } from '../../constants';
import { searchPath } from './searchFilters';
import './SearchForm.css';

// Holds its own draft state; give it a `key` that changes with the URL to reset it.
export default function SearchForm({ initialQuery = '', initialSport = '' }) {
  const navigate = useNavigate();
  const id = useId();
  const [q, setQ] = useState(initialQuery);
  const [sport, setSport] = useState(initialSport);

  const onSubmit = (e) => {
    e.preventDefault();
    navigate(searchPath({ q, sport }));
  };

  return (
    <form role="search" aria-label="Search courts" className="court-search" onSubmit={onSubmit}>
      <label className="visually-hidden" htmlFor={`${id}-sport`}>Sport</label>
      <select
        id={`${id}-sport`}
        className="ryc-input court-search__sport"
        value={sport}
        onChange={(e) => setSport(e.target.value)}
      >
        <option value="">All sports</option>
        {ALLOWED_SPORTS.map((s) => <option key={s} value={s}>{s}</option>)}
      </select>

      <label className="visually-hidden" htmlFor={`${id}-q`}>Court name or state</label>
      <input
        id={`${id}-q`}
        type="search"
        enterKeyHint="search"
        className="ryc-input court-search__input"
        placeholder={sport ? `Search ${sport} courts by name or state` : 'Court name or state, e.g. GA'}
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />

      <button type="submit" className="ryc-btn ryc-btn--primary court-search__submit">
        <i className="bi bi-search" aria-hidden="true" />
        Search
      </button>
    </form>
  );
}
