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
      <svg className="court-search__icon" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" focusable="false">
        <circle cx="8.5" cy="8.5" r="5.75" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <path d="M13 13l4.25 4.25" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>

      <label className="visually-hidden" htmlFor={`${id}-q`}>Court name or state</label>
      <input
        id={`${id}-q`}
        type="search"
        enterKeyHint="search"
        className="court-search__input"
        placeholder={sport ? `${sport} courts by name or state` : 'Court name or state'}
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />

      <span className="court-search__sport">
        <label className="visually-hidden" htmlFor={`${id}-sport`}>Sport</label>
        <select id={`${id}-sport`} value={sport} onChange={(e) => setSport(e.target.value)}>
          <option value="">All sports</option>
          {ALLOWED_SPORTS.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </span>

      <button type="submit" className="ryc-btn court-search__submit">Search</button>
    </form>
  );
}
