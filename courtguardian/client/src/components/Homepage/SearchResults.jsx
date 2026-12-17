import React, { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ALLOWED_SPORTS } from '../../constants';
import { pluralize } from '../../utils/courtFormat';
import CourtCard from '../Court/CourtCard';
import { SkeletonCard, StateBlock } from '../ui';
import SearchForm from './SearchForm';
import SearchFilterBar from './SearchFilterBar';
import useCourtSearch from './useCourtSearch';
import { SORT_LABELS, refineCourts, searchPath, sportCounts } from './searchFilters';
import './SearchResults.css';

const SKELETONS = 6;
const toNumber = (value) => (value ? Number(value) : NaN);

export default function SearchResults() {
  const [searchParams, setSearchParams] = useSearchParams();
  const q = (searchParams.get('q') || '').trim();
  const rawSport = searchParams.get('sport');
  const sport = ALLOWED_SPORTS.includes(rawSport) ? rawSport : '';
  const lat = toNumber(searchParams.get('lat'));
  const lng = toNumber(searchParams.get('lng'));
  const sort = searchParams.get('sort') || '';
  const active = Boolean(q || sport || searchParams.get('lat') || searchParams.get('show') === 'all' || sort);

  const search = useCourtSearch({ q, sport, sort: SORT_LABELS[sort] ? sort : undefined, lat, lng, active });
  const visible = useMemo(() => refineCourts(search.courts, { q, sort }), [search.courts, q, sort]);
  const counts = useMemo(() => (sport ? [] : sportCounts(visible)), [sport, visible]);

  const updateParams = (change) => {
    const next = new URLSearchParams(searchParams);
    change(next);
    next.delete('show');
    if (![...next.keys()].length) next.set('show', 'all');
    setSearchParams(next);
  };
  const remove = (...keys) => updateParams((next) => keys.forEach((key) => next.delete(key)));
  const pickSport = (name) => updateParams((next) => next.set('sport', name));
  const hasFilters = Boolean(q || sport || search.near || sort);

  let heading = 'Search courts';
  if (search.status === 'loading') heading = 'Searching courts…';
  else if (search.status === 'ready') {
    heading = `${pluralize(visible.length, 'court')}${q ? ` for “${q}”` : ''}${search.near ? ' near you' : ''}`;
  }

  let body;
  if (!active) {
    body = (
      <StateBlock
        title="Search for courts"
        message="Search by court name, state or sport."
        action={<Link to={searchPath()} className="ryc-btn ryc-btn--primary">Browse all courts</Link>}
      />
    );
  } else if (search.status === 'loading') {
    body = (
      <ul className="search-page__grid" aria-hidden="true">
        {Array.from({ length: SKELETONS }, (_, i) => <li key={i}><SkeletonCard /></li>)}
      </ul>
    );
  } else if (search.status === 'error') {
    body = (
      <StateBlock
        variant="error"
        title="Couldn't load courts"
        message="Check your connection and try again."
        action={<button type="button" className="ryc-btn ryc-btn--primary" onClick={search.retry}>Retry</button>}
      />
    );
  } else if (!visible.length) {
    body = (
      <StateBlock
        title="No courts found"
        message="Try different words or remove a filter."
        action={(
          <>
            {hasFilters && <Link to={searchPath()} className="ryc-btn ryc-btn--primary">Clear filters</Link>}
            <Link to="/" className="ryc-btn ryc-btn--secondary">Back to home</Link>
          </>
        )}
      />
    );
  } else {
    body = (
      <>
        <ul className="search-page__grid">
          {visible.map((court) => (
            <li key={court.id}><CourtCard court={court} query={q} showFlags /></li>
          ))}
        </ul>
        {search.hasMore && (
          <div className="search-page__more">
            <p className="search-page__note">Loaded {search.courts.length} of {search.total} matches</p>
            <button type="button" className="ryc-btn ryc-btn--secondary" onClick={search.loadMore} disabled={search.loadingMore}>
              {search.loadingMore ? 'Loading…' : 'Load more courts'}
            </button>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="ryc-page search-page">
      <Link to="/" className="search-page__back">
        <i className="bi bi-arrow-left" aria-hidden="true" /> Back to Home
      </Link>
      <h1 className="search-page__title"><span role="status">{heading}</span></h1>
      {search.near && search.status === 'ready' && <p className="search-page__note">Sorted by distance, within 31 miles</p>}

      <SearchForm key={`${q}|${sport}`} initialQuery={q} initialSport={sport} />

      <SearchFilterBar
        q={q}
        sport={sport}
        near={search.near}
        sort={sort}
        sportCounts={search.status === 'ready' ? counts : []}
        remove={remove}
        pickSport={pickSport}
      />

      {body}
    </div>
  );
}
