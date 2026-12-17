import React from 'react';
import { SORT_LABELS } from './searchFilters';

function RemovableChip({ label, onRemove }) {
  return (
    <span className="ryc-chip ryc-chip--info search-filters__chip">
      {label}
      <button type="button" className="search-filters__remove" onClick={onRemove} aria-label={`Remove filter ${label}`}>
        <i className="bi bi-x" aria-hidden="true" />
      </button>
    </span>
  );
}

// remove(...keys) drops URL params; pickSport(sport) narrows results to one sport.
export default function SearchFilterBar({ q, sport, near, sort, sportCounts, remove, pickSport }) {
  const active = [
    q && { label: `“${q}”`, keys: ['q'] },
    sport && { label: sport, keys: ['sport'] },
    near && { label: 'Near you', keys: ['lat', 'lng'] },
    SORT_LABELS[sort] && { label: SORT_LABELS[sort], keys: ['sort'] },
  ].filter(Boolean);

  if (!active.length && !sportCounts.length) return null;

  return (
    <div className="search-filters">
      {active.length > 0 && (
        <div className="search-filters__row" role="group" aria-label="Active filters">
          {active.map(({ label, keys }) => <RemovableChip key={label} label={label} onRemove={() => remove(...keys)} />)}
        </div>
      )}
      {sportCounts.length > 1 && (
        <div className="search-filters__row" role="group" aria-label="Filter by sport">
          {sportCounts.map(({ sport: name, count }) => (
            <button key={name} type="button" className="ryc-chip" onClick={() => pickSport(name)}>
              {name} <span className="search-filters__count">{count}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
