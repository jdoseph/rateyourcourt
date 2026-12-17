import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../../api';

export const REVIEW_SORTS = [
  { value: 'recent', label: 'Most recent' },
  { value: 'highest', label: 'Highest rated' },
  { value: 'lowest', label: 'Lowest rated' },
];

const isAbort = (err) => err?.name === 'AbortError';

export async function uploadReviewPhotos(courtId, reviewId, files) {
  if (!files?.length) return;
  const form = new FormData();
  files.forEach((file) => form.append('photos', file));
  await apiFetch(`/courts/${courtId}/reviews/${reviewId}/photos`, { method: 'POST', body: form });
}

// Loads one court page: court, reviews (sortable), photos and saved status. Stale responses are aborted.
export default function useCourt(courtId, loggedIn) {
  const [court, setCourt] = useState(null);
  const [courtStatus, setCourtStatus] = useState('loading'); // loading | ready | notFound | error
  const [courtError, setCourtError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [sort, setSort] = useState('recent');
  const [reviews, setReviews] = useState([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [reviewsError, setReviewsError] = useState(null);

  const [photos, setPhotos] = useState([]);
  const [photosLoading, setPhotosLoading] = useState(true);

  const [isSaved, setIsSaved] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setCourtStatus('loading');
    setCourtError(null);
    setPhotosLoading(true);

    apiFetch(`/courts/${courtId}`, { signal, auth: false })
      .then((data) => {
        setCourt(data);
        setCourtStatus('ready');
      })
      .catch((err) => {
        if (isAbort(err)) return;
        setCourt(null);
        setCourtStatus(err.status === 404 ? 'notFound' : 'error');
        setCourtError(err.message);
      });

    apiFetch(`/courts/${courtId}/photos`, { signal })
      .then((data) => setPhotos(Array.isArray(data) ? data : []))
      .catch((err) => { if (!isAbort(err)) setPhotos([]); })
      .finally(() => { if (!signal.aborted) setPhotosLoading(false); });

    return () => controller.abort();
  }, [courtId, reloadKey]);

  useEffect(() => {
    const controller = new AbortController();
    setReviewsLoading(true);
    setReviewsError(null);
    apiFetch(`/courts/${courtId}/reviews?sort=${sort}`, { signal: controller.signal })
      .then((data) => setReviews(Array.isArray(data) ? data : []))
      .catch((err) => { if (!isAbort(err)) setReviewsError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setReviewsLoading(false); });
    return () => controller.abort();
  }, [courtId, sort, reloadKey]);

  useEffect(() => {
    if (!loggedIn) {
      setIsSaved(false);
      return undefined;
    }
    const controller = new AbortController();
    apiFetch(`/users/saved-courts/${courtId}/status`, { signal: controller.signal })
      .then((data) => setIsSaved(Boolean(data?.isSaved)))
      .catch(() => {}); // status is cosmetic; the toggle still works
    return () => controller.abort();
  }, [courtId, loggedIn]);

  // Refreshes after a mutation: no loading flags, so the page never unmounts. Errors reach the caller.
  const refresh = useCallback(() => Promise.all([
    apiFetch(`/courts/${courtId}`, { auth: false }).then(setCourt),
    apiFetch(`/courts/${courtId}/reviews?sort=${sort}`).then((data) => setReviews(Array.isArray(data) ? data : [])),
    apiFetch(`/courts/${courtId}/photos`).then((data) => setPhotos(Array.isArray(data) ? data : [])),
  ]), [courtId, sort]);

  const toggleSaved = useCallback(async () => {
    await apiFetch(`/users/saved-courts/${courtId}`, { method: isSaved ? 'DELETE' : 'POST' });
    setIsSaved(!isSaved);
    return !isSaved;
  }, [courtId, isSaved]);

  return {
    court, courtStatus, courtError, retry: () => setReloadKey((k) => k + 1),
    reviews, reviewsLoading, reviewsError, sort, setSort,
    photos, photosLoading,
    isSaved, toggleSaved,
    refresh,
  };
}
