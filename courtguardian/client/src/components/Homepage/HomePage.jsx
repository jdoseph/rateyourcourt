import React, { useEffect, useMemo, useState } from 'react';
import { apiFetch } from '../../api';
import { StateBlock } from '../ui';
import HeroSection from './HeroSection';
import CourtCarousel from './CourtCarousel';
import InfoSection from './InfoSection';
import CallToActionSection from './CallToActionSection';
import DiscoverySection from './DiscoverySection';
import { searchPath } from './searchFilters';
import './Homepage.css';

const ROW_SIZE = 10;
const byRating = (a, b) => (Number(b.average_rating) || 0) - (Number(a.average_rating) || 0);
const byReviews = (a, b) => (Number(b.review_count) || 0) - (Number(a.review_count) || 0);

export default function HomePage({ onSignUp }) {
  const [courts, setCourts] = useState([]);
  const [status, setStatus] = useState('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    // shortcut: ranks the first 100 courts by name (server max page); needs a server ?sort= param for a true top 10.
    apiFetch('/courts?limit=100', { auth: false, signal: controller.signal })
      .then((data) => {
        setCourts(Array.isArray(data) ? data : []);
        setStatus('ready');
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setStatus('error');
      });
    return () => controller.abort();
  }, [attempt]);

  const topRated = useMemo(() => [...courts].sort(byRating).slice(0, ROW_SIZE), [courts]);
  const mostReviewed = useMemo(() => [...courts].sort(byReviews).slice(0, ROW_SIZE), [courts]);
  const loading = status === 'loading';

  return (
    <div className="home">
      <HeroSection />

      <div className="ryc-page home__content">
        {status === 'error' ? (
          <StateBlock
            variant="error"
            title="Couldn't load courts"
            message="Check your connection and try again."
            action={<button type="button" className="ryc-btn ryc-btn--primary" onClick={() => setAttempt((n) => n + 1)}>Retry</button>}
          />
        ) : (
          <>
            <CourtCarousel title="Top Rated Courts" courts={topRated} loading={loading} seeAllTo={searchPath({ sort: 'rating' })} />
            <CourtCarousel title="Most Reviewed Courts" courts={mostReviewed} loading={loading} variant="reviews" seeAllTo={searchPath({ sort: 'reviews' })} />
          </>
        )}

        <DiscoverySection onSignUp={onSignUp} />
        <InfoSection />
        <CallToActionSection />
      </div>
    </div>
  );
}
