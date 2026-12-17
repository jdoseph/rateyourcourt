import React, { useEffect, useState } from 'react';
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

export default function HomePage({ onSignUp }) {
  const [rows, setRows] = useState({ topRated: [], mostReviewed: [] });
  const [status, setStatus] = useState('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const load = (sort) => apiFetch(`/courts?sort=${sort}&limit=${ROW_SIZE}`, { auth: false, signal: controller.signal })
      .then((data) => (Array.isArray(data) ? data : []));
    setStatus('loading');
    Promise.all([load('rating'), load('reviews')])
      .then(([topRated, mostReviewed]) => {
        setRows({ topRated, mostReviewed });
        setStatus('ready');
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setStatus('error');
      });
    return () => controller.abort();
  }, [attempt]);

  const { topRated, mostReviewed } = rows;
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
