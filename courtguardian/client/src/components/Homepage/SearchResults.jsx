import React, { Suspense, lazy, useMemo, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ALLOWED_SPORTS } from '../../constants';
import { pluralize } from '../../utils/courtFormat';
import CourtCard from '../Court/CourtCard';
import { StateBlock } from '../ui';
import SearchForm from './SearchForm';
import SearchFilterBar from './SearchFilterBar';
import useCourtSearch from './useCourtSearch';
import { SORT_LABELS, refineCourts, searchPath, sportCounts } from './searchFilters';
import './SearchResults.css';

// The map is decorative: if its chunk fails to load (offline, stale deploy), render nothing instead of crashing the page.
const CourtMap = lazy(() => import('../Map/CourtMap').catch(() => ({ default: () => null })));

const toNumber = (value) => (value ? Number(value) : NaN);

export default function SearchResults() {
  const [searchParams, setSearchParams] = useSearchParams();
  const q = (searchParams.get('q') || '').trim();
  const rawSport = searchParams.get('sport');
  const sport = ALLOWED_SPORTS.includes(rawSport) ? rawSport : '';
  const lat = toNumber(searchParams.get('lat'));
  const lng = toNumber(searchParams.get('lng'));
  const sort = searchParams.get('sort') || '';
  const mapView = searchParams.get('view') === 'map';
  const active = Boolean(q || sport || searchParams.get('lat') || searchParams.get('show') === 'all' || sort);

  const search = useCourtSearch({ q, sport, sort: SORT_LABELS[sort] ? sort : undefined, lat, lng, active });
  const visible = useMemo(() => refineCourts(search.courts, { q, sort }), [search.courts, q, sort]);
  const counts = useMemo(() => sportCounts(visible), [visible]);
  const headingRef = useRef(null);

  const updateParams = (change) => {
    const next = new URLSearchParams(searchParams);
    change(next);
    next.delete('show');
    if (![...next.keys()].some((key) => key !== 'view')) next.set('show', 'all');
    setSearchParams(next);
  };
  // The button the user pressed may unmount, so focus goes to the stable results heading.
  const remove = (...keys) => {
    updateParams((next) => keys.forEach((key) => next.delete(key)));
    headingRef.current?.focus();
  };
  const pickSport = (name) => updateParams((next) => (name ? next.set('sport', name) : next.delete('sport')));
  // view is presentation only, so it bypasses updateParams (which would drop show=all).
  const setView = (map) => {
    const next = new URLSearchParams(searchParams);
    if (map) next.set('view', 'map');
    else next.delete('view');
    setSearchParams(next, { replace: true });
  };
  const hasFilters = Boolean(q || sport || search.near || sort);

  let heading = 'Search courts';
  if (search.status === 'loading') heading = 'Searching courts…';
  else if (search.status === 'ready') {
    heading = pluralize(visible.length, 'court');
  }
  const echo = [q && `for “${q}”`, sport].filter(Boolean).join(' · ');

  let body;
  if (!active) {
    body = (
      <StateBlock
        title="Search for courts"
        message="Search by court name, state or sport."
        action={<Link to={searchPath()} className="ryc-btn">Browse all courts</Link>}
      />
    );
  } else if (search.status === 'loading') {
    body = <StateBlock variant="loading" />;
  } else if (search.status === 'error') {
    body = (
      <StateBlock
        variant="error"
        title="Couldn't load courts"
        message="Check your connection and try again."
        action={<button type="button" className="ryc-btn" onClick={search.retry}>Retry</button>}
      />
    );
  } else if (!visible.length) {
    body = (
      <StateBlock
        title="No courts found"
        message="Try different words or remove a filter."
        action={(
          <>
            {hasFilters && <Link to={searchPath()} className="ryc-btn">Clear filters</Link>}
            <Link to="/" className="ryc-btn ryc-btn--text">Back to home</Link>
          </>
        )}
      />
    );
  } else {
    body = (
      <>
        <div className="ryc-tabs ryc-tabs--fit search-page__view" role="group" aria-label="Results view">
          <button type="button" aria-current={!mapView || undefined} onClick={() => setView(false)}>List</button>
          <button type="button" aria-current={mapView || undefined} onClick={() => setView(true)}>Map</button>
        </div>
        {mapView && (
          <Suspense fallback={<div className="court-map-placeholder" aria-hidden="true" />}>
            <CourtMap courts={visible} label={`Map of ${pluralize(visible.length, 'court')}`} />
          </Suspense>
        )}
        <ul className="ryc-list">
          {visible.map((court) => (
            <li key={court.id}><CourtCard court={court} query={q} showFlags /></li>
          ))}
        </ul>
        {search.hasMore && (
          <div className="search-page__more">
            <button type="button" className="ryc-btn ryc-btn--ghost" onClick={search.loadMore} disabled={search.loadingMore}>
              {search.loadingMore ? 'Loading…' : 'Load more courts'}
            </button>
            <p className="ryc-meta ryc-num">{search.courts.length} of {search.total}</p>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="ryc-page search-page">
      <div className="search-page__head">
        <h1 className="search-page__title" ref={headingRef} tabIndex={-1}><span role="status">{heading}</span></h1>
        {(echo || search.near) && search.status === 'ready' && (
          <p className="search-page__note">
            {echo}{search.near && <>{echo && ' · '}near you, by distance, within <span className="ryc-num">31</span> mi</>}
          </p>
        )}
      </div>

      {/* The sport tabs in SearchFilterBar are the scope bar here, so the form drops its sport select. */}
      <SearchForm key={`${q}|${sport}`} initialQuery={q} initialSport={sport} showSport={false} />

      <SearchFilterBar
        q={q}
        sport={sport}
        near={search.near}
        sort={sort}
        sportCounts={search.status === 'ready' ? counts : []}
        total={visible.length}
        remove={remove}
        pickSport={pickSport}
      />

      {body}
    </div>
  );
}
