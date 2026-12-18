import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../../api';

export const REVIEW_SORTS = [
  { value: 'recent', label: 'Most recent' },
  { value: 'highest', label: 'Highest rated' },
  { value: 'lowest', label: 'Lowest rated' },
  { value: 'helpful', label: 'Most helpful' },
];

const isAbort = (err) => err?.name === 'AbortError';

export async function uploadReviewPhotos(courtId, reviewId, files) {
  if (!files?.length) return;
  const form = new FormData();
  files.forEach((file) => form.append('photos', file));
  await apiFetch(`/courts/${courtId}/reviews/${reviewId}/photos`, { method: 'POST', body: form });
}

// Loads one court page: court, reviews (sortable), photos, verification info and saved status. Stale responses are aborted.
// Reviews and photos refetch when auth changes, because is_own_review comes from the request's token.
export default function useCourt(courtId, loggedIn) {
  const [court, setCourt] = useState(null);
  const [courtStatus, setCourtStatus] = useState('loading'); // loading | ready | notFound | error
  const [courtError, setCourtError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [sort, setSort] = useState('recent');
  const [reviews, setReviews] = useState([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [reviewsError, setReviewsError] = useState(null);
  const [reviewsKey, setReviewsKey] = useState(0);

  const [photos, setPhotos] = useState([]);
  const [photosLoading, setPhotosLoading] = useState(true);

  const [verification, setVerification] = useState(null); // null until loaded; stays null if it fails

  const [isSaved, setIsSaved] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setCourtStatus('loading');
    setCourtError(null);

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

    setVerification(null);
    apiFetch(`/verifications/court/${courtId}`, { signal, auth: false })
      .then(setVerification)
      .catch(() => {}); // optional section: hidden when it cannot load

    return () => controller.abort();
  }, [courtId, reloadKey]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setPhotosLoading(true);
    apiFetch(`/courts/${courtId}/photos`, { signal })
      .then((data) => setPhotos(Array.isArray(data) ? data : []))
      .catch((err) => { if (!isAbort(err)) setPhotos([]); })
      .finally(() => { if (!signal.aborted) setPhotosLoading(false); });
    return () => controller.abort();
  }, [courtId, reloadKey, loggedIn]);

  useEffect(() => {
    const controller = new AbortController();
    setReviewsLoading(true);
    setReviewsError(null);
    apiFetch(`/courts/${courtId}/reviews?sort=${sort}`, { signal: controller.signal })
      .then((data) => setReviews(Array.isArray(data) ? data : []))
      .catch((err) => { if (!isAbort(err)) setReviewsError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setReviewsLoading(false); });
    return () => controller.abort();
  }, [courtId, sort, reloadKey, reviewsKey, loggedIn]);

  useEffect(() => {
    setIsSaved(false); // never carry the previous court's flag over
    if (!loggedIn) return undefined;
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
    apiFetch(`/verifications/court/${courtId}`, { auth: false }).then(setVerification).catch(() => {}),
  ]), [courtId, sort]);

  const toggleSaved = useCallback(async () => {
    const next = !isSaved;
    try {
      await apiFetch(`/users/saved-courts/${courtId}`, { method: next ? 'POST' : 'DELETE' });
    } catch (err) {
      // 409 on save / 404 on unsave mean the server already has the state we want.
      if (err.status !== (next ? 409 : 404)) throw err;
    }
    setIsSaved(next);
    return next;
  }, [courtId, isSaved]);

  return {
    court, courtStatus, courtError, retry: () => setReloadKey((k) => k + 1),
    reviews, reviewsLoading, reviewsError, retryReviews: () => setReviewsKey((k) => k + 1), sort, setSort,
    photos, photosLoading, verification,
    isSaved, toggleSaved,
    refresh,
  };
}
