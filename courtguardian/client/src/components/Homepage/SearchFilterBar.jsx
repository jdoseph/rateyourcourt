import React from 'react';
import { SORT_LABELS } from './searchFilters';

// remove(...keys) drops URL params; pickSport(sport) narrows results to one sport ('' = all).
export default function SearchFilterBar({ q, sport, near, sort, sportCounts, total, remove, pickSport }) {
  const active = [
    q && { label: `“${q}”`, keys: ['q'] },
    near && { label: 'Near you', keys: ['lat', 'lng'] },
    SORT_LABELS[sort] && { label: SORT_LABELS[sort], keys: ['sort'] },
  ].filter(Boolean);
  const showTabs = Boolean(sport) || sportCounts.length > 0; // the scope bar for /search, so it shows whenever there are results

  if (!active.length && !showTabs) return null;

  return (
    <div className="search-filters">
      {showTabs && (
        <div className="ryc-tabs" role="group" aria-label="Filter by sport">
          <button type="button" aria-current={!sport || undefined} onClick={() => pickSport('')}>
            All {!sport && <span className="ryc-num search-filters__count">{total}</span>}
          </button>
          {sportCounts.map(({ sport: name, count }) => (
            <button key={name} type="button" aria-current={sport === name || undefined} onClick={() => pickSport(name)}>
              {name} <span className="ryc-num search-filters__count">{count}</span>
            </button>
          ))}
        </div>
      )}
      {active.length > 0 && (
        <div className="search-filters__active" role="group" aria-label="Active filters">
          {active.map(({ label, keys }) => (
            <button key={label} type="button" className="ryc-chip" onClick={() => remove(...keys)}
              aria-label={`Remove filter ${label}`}>
              {label} <span aria-hidden="true">×</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
