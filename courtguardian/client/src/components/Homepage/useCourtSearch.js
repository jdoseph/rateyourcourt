import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch } from '../../api';
import { useToast } from '../../context/ToastContext';

const PAGE_SIZE = 100; // server maximum
const NEAR_RADIUS_M = 50000;
const EMPTY = { status: 'idle', courts: [], total: null };

function query(fields) {
  const params = new URLSearchParams();
  Object.entries(fields).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') params.set(key, value);
  });
  return params.toString();
}

/**
 * Loads courts for the search page. Name/sport searches page through /courts (with /courts/count
 * for the total); a lat/lng search uses /courts/search, which returns up to 50 courts by distance.
 */
export default function useCourtSearch({ q, sport, sort, lat, lng, active }) {
  const { showError } = useToast();
  const [state, setState] = useState(EMPTY);
  const [loadingMore, setLoadingMore] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const generation = useRef(0);
  const near = Number.isFinite(lat) && Number.isFinite(lng);

  useEffect(() => {
    const gen = ++generation.current;
    setLoadingMore(false);
    if (!active) {
      setState(EMPTY);
      return undefined;
    }
    const controller = new AbortController();
    const options = { auth: false, signal: controller.signal };
    setState({ status: 'loading', courts: [], total: null });

    const request = near
      ? apiFetch(`/courts/search?${query({ latitude: lat, longitude: lng, radius: NEAR_RADIUS_M, sportType: sport, searchTerm: q })}`, options)
        .then((data) => ({ courts: data?.courts || [], total: null }))
      : Promise.all([
        apiFetch(`/courts?${query({ sport_type: sport, searchTerm: q, sort, limit: PAGE_SIZE })}`, options),
        apiFetch(`/courts/count?${query({ sport_type: sport, searchTerm: q })}`, options)
          .then((data) => data?.total_count ?? null)
          .catch(() => null), // the count only drives "Load more"; results still show without it
      ]).then(([courts, total]) => ({ courts: Array.isArray(courts) ? courts : [], total }));

    request
      .then((result) => {
        if (gen === generation.current) setState({ status: 'ready', ...result });
      })
      .catch((err) => {
        if (err.name !== 'AbortError' && gen === generation.current) setState({ ...EMPTY, status: 'error' });
      });
    return () => controller.abort();
  }, [active, near, lat, lng, q, sport, sort, attempt]);

  const loadMore = useCallback(async () => {
    const gen = generation.current;
    setLoadingMore(true);
    try {
      const more = await apiFetch(
        `/courts?${query({ sport_type: sport, searchTerm: q, sort, limit: PAGE_SIZE, offset: state.courts.length })}`,
        { auth: false },
      );
      if (gen === generation.current) {
        setState((s) => ({ ...s, courts: [...s.courts, ...(Array.isArray(more) ? more : [])] }));
      }
    } catch {
      if (gen === generation.current) showError("Couldn't load more courts. Try again.");
    } finally {
      if (gen === generation.current) setLoadingMore(false);
    }
  }, [q, sport, sort, state.courts.length, showError]);

  return {
    ...state,
    near,
    hasMore: !near && state.total !== null && state.courts.length < state.total,
    loadingMore,
    loadMore,
    retry: () => setAttempt((n) => n + 1),
  };
}
