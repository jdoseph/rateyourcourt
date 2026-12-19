import React, { useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ALLOWED_SPORTS } from '../../constants';
import { searchPath } from './searchFilters';
import './SearchForm.css';

// Holds its own draft state; give it a `key` that changes with the URL to reset it.
// showSport={false} drops the sport chip (/search has its own sport tabs); children render in the chip row (home quick searches).
export default function SearchForm({ initialQuery = '', initialSport = '', showSport = true, children }) {
  const navigate = useNavigate();
  const id = useId();
  const inputRef = useRef(null);
  const [q, setQ] = useState(initialQuery);
  const [sport, setSport] = useState(initialSport);

  const go = (next) => {
    navigate(searchPath(next));
    inputRef.current?.blur(); // closes the phone keyboard so the results show
  };
  const onSubmit = (e) => {
    e.preventDefault();
    go({ q, sport });
  };
  const pickSport = (value) => {
    setSport(value);
    go({ q, sport: value });
  };
  const clear = () => {
    setQ('');
    inputRef.current?.focus();
  };

  return (
    <form role="search" aria-label="Search courts" className="court-search" onSubmit={onSubmit}>
      <div className="court-search__field">
        {/* The icon sits inside the label, so tapping it focuses the field. */}
        <label className="court-search__icon" htmlFor={`${id}-q`}>
          <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" focusable="false">
            <circle cx="8.75" cy="8.75" r="5.75" fill="none" stroke="currentColor" strokeWidth="1.7" />
            <path d="M13.25 13.25l4 4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          </svg>
          <span className="visually-hidden">Court name or state</span>
        </label>
        <input
          ref={inputRef}
          id={`${id}-q`}
          type="search"
          enterKeyHint="search"
          inputMode="search"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          className="court-search__input"
          placeholder="Search courts, cities or states"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        {q !== '' && (
          // "Clear", not "Clear search": e2e finds the submit by the substring "Search".
          <button type="button" className="court-search__clear" aria-label="Clear" onClick={clear}>
            <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" focusable="false">
              <path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        )}
        <button type="submit" className="ryc-btn court-search__submit">
          <svg className="court-search__arrow" viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" focusable="false">
            <path d="M4 10h11.5M11 5.5l4.5 4.5-4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="court-search__submit-text">Search</span>
        </button>
      </div>

      {(showSport || children) && (
        <div className="court-search__chips">
          {showSport && (
            <>
              <label className="visually-hidden" htmlFor={`${id}-sport`}>Sport</label>
              <select
                id={`${id}-sport`}
                className={`court-search__sport${sport ? ' is-set' : ''}`}
                value={sport}
                onChange={(e) => pickSport(e.target.value)}
              >
                <option value="">All sports</option>
                {ALLOWED_SPORTS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </>
          )}
          {children}
        </div>
      )}
    </form>
  );
}
