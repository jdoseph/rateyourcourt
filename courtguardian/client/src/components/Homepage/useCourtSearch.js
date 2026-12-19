import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigationType } from 'react-router-dom';
import { apiFetch } from '../../api';
import { useToast } from '../../context/ToastContext';

const PAGE_SIZE = 24;
const NEAR_RADIUS_M = 50000;
const EMPTY = { status: 'idle', courts: [], total: null, counts: null, more: false };
// Last search's loaded rows and scroll, so browser Back from a court restores the list instead of reloading page 1.
const CACHE_KEY = 'courtSearch';
const SCROLL_KEY = 'courtSearch:y';

function readCache(key, storageKey) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey));
    return saved?.key === key ? saved : null;
  } catch {
    return null;
  }
}
function writeCache(storageKey, value) {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(value));
  } catch {
    // storage full or blocked: Back just reloads the first page
  }
}

function query(fields) {
  const params = new URLSearchParams();
  Object.entries(fields).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') params.set(key, value);
  });
  return params.toString();
}

/**
 * Loads courts for the search page, PAGE_SIZE at a time. Name/sport searches page through /courts (with
 * /courts/count for the total); a lat/lng search pages through /courts/search by distance (hasMore, no total).
 */
export default function useCourtSearch({ q, sport, sort, lat, lng, active }) {
  const { showError } = useToast();
  const navigationType = useNavigationType();
  const [state, setState] = useState(EMPTY);
  const [loadingMore, setLoadingMore] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const generation = useRef(0);
  const restoreY = useRef(null);
  const near = Number.isFinite(lat) && Number.isFinite(lng);
  const key = JSON.stringify([q, sport, sort, lat, lng]);
  // Near results re-sorted by rating can't page by distance, so they load the server maximum in one go.
  const nearLimit = sort ? 100 : PAGE_SIZE;
  const nearUrl = (offset) => `/courts/search?${query({
    latitude: lat, longitude: lng, radius: NEAR_RADIUS_M, sportType: sport, searchTerm: q, limit: nearLimit, offset,
  })}`;

  useEffect(() => {
    const gen = ++generation.current;
    setLoadingMore(false);
    if (!active) {
      setState(EMPTY);
      return undefined;
    }
    const cached = navigationType === 'POP' && readCache(key, CACHE_KEY);
    if (cached) {
      restoreY.current = readCache(key, SCROLL_KEY)?.y ?? null;
      setState({ status: 'ready', courts: cached.courts, total: cached.total, counts: cached.counts ?? null, more: cached.more });
      return undefined;
    }
    const controller = new AbortController();
    const options = { auth: false, signal: controller.signal };
    setState({ status: 'loading', courts: [], total: null, counts: null, more: false });

    const request = near
      ? apiFetch(nearUrl(0), options)
        .then((data) => ({ courts: data?.courts || [], total: null, counts: null, more: Boolean(data?.hasMore) && !sort }))
      : Promise.all([
        apiFetch(`/courts?${query({ sport_type: sport, searchTerm: q, sort, limit: PAGE_SIZE })}`, options),
        apiFetch(`/courts/count?${query({ sport_type: sport, searchTerm: q })}`, options)
          .catch(() => null), // the count only drives the totals and "Load more"; results still show without it
      ]).then(([courts, count]) => ({
        courts: Array.isArray(courts) ? courts : [],
        total: count?.total_count ?? null,
        counts: count?.by_sport ? { all: count.all_count, bySport: count.by_sport } : null,
        more: false,
      }));

    request
      .then((result) => {
        if (gen === generation.current) setState({ status: 'ready', ...result });
      })
      .catch((err) => {
        if (err.name !== 'AbortError' && gen === generation.current) setState({ ...EMPTY, status: 'error' });
      });
    return () => controller.abort();
    // navigationType and nearUrl are read only when the search itself changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, near, lat, lng, q, sport, sort, attempt]);

  // Remember what is loaded and where the page is scrolled, for Back.
  useEffect(() => {
    if (state.status === 'ready') writeCache(CACHE_KEY, { key, courts: state.courts, total: state.total, counts: state.counts, more: state.more });
  }, [state, key]);
  useEffect(() => {
    if (state.status !== 'ready') return undefined;
    let frame = 0;
    const path = window.location.pathname;
    // After a link click the URL changes first; the shorter next page's clamped scroll must not overwrite the saved one.
    const onScroll = () => {
      if (window.location.pathname !== path) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (window.location.pathname === path) writeCache(SCROLL_KEY, { key, y: window.scrollY });
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
    };
  }, [state.status, key]);
  useLayoutEffect(() => {
    if (state.status === 'ready' && restoreY.current !== null) {
      window.scrollTo(0, restoreY.current);
      restoreY.current = null;
    }
  }, [state]);

  const loadMore = useCallback(async () => {
    const gen = generation.current;
    setLoadingMore(true);
    try {
      if (near) {
        const data = await apiFetch(nearUrl(state.courts.length), { auth: false });
        if (gen === generation.current) {
          setState((s) => ({ ...s, courts: [...s.courts, ...(data?.courts || [])], more: Boolean(data?.hasMore) }));
        }
      } else {
        const more = await apiFetch(
          `/courts?${query({ sport_type: sport, searchTerm: q, sort, limit: PAGE_SIZE, offset: state.courts.length })}`,
          { auth: false },
        );
        if (gen === generation.current) {
          setState((s) => ({ ...s, courts: [...s.courts, ...(Array.isArray(more) ? more : [])] }));
        }
      }
    } catch {
      if (gen === generation.current) showError("Couldn't load more courts. Try again.");
    } finally {
      if (gen === generation.current) setLoadingMore(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [near, lat, lng, q, sport, sort, state.courts.length, showError]);

  return {
    ...state,
    near,
    hasMore: near ? state.more : state.total !== null && state.courts.length < state.total,
    loadingMore,
    loadMore,
    retry: () => setAttempt((n) => n + 1),
  };
}
