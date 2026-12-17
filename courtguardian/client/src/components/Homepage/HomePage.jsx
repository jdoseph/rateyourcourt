import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../../api';
import CourtCard from '../Court/CourtCard';
import { StateBlock } from '../ui';
import HeroSection from './HeroSection';
import DiscoverySection from './DiscoverySection';
import { searchPath } from './searchFilters';
import './Homepage.css';

const LIST_SIZE = 5;

function RankedList({ title, courts, loading, seeAllTo }) {
  const titleId = `home-list-${title.replace(/\s+/g, '-').toLowerCase()}`;
  let body;
  if (loading) body = <StateBlock variant="loading" />;
  else if (!courts.length) body = <StateBlock title="No courts yet" message="Be the first to add and review a court." headingLevel={3} />;
  else {
    body = (
      <ol className="ryc-list">
        {courts.map((court, i) => <li key={court.id}><CourtCard court={court} rank={i + 1} /></li>)}
      </ol>
    );
  }
  return (
    <section className="home-list" aria-labelledby={titleId} aria-busy={loading || undefined}>
      <div className="home-list__head">
        <h2 id={titleId}>{title}</h2>
        <Link to={seeAllTo} className="home-list__all" aria-label={`See all ${title.toLowerCase()} courts`}>See all →</Link>
      </div>
      {body}
    </section>
  );
}

export default function HomePage({ onSignUp }) {
  const [rows, setRows] = useState({ topRated: [], mostReviewed: [] });
  const [status, setStatus] = useState('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const load = (sort) => apiFetch(`/courts?sort=${sort}&limit=${LIST_SIZE}`, { auth: false, signal: controller.signal })
      .then((data) => (Array.isArray(data) ? data.slice(0, LIST_SIZE) : []));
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

  const loading = status === 'loading';

  return (
    <div className="ryc-page home">
      <HeroSection />

      {status === 'error' ? (
        <StateBlock
          variant="error"
          title="Couldn't load courts"
          message="Check your connection and try again."
          action={<button type="button" className="ryc-btn" onClick={() => setAttempt((n) => n + 1)}>Retry</button>}
        />
      ) : (
        <div className="home__lists">
          <RankedList title="Top rated" courts={rows.topRated} loading={loading} seeAllTo={searchPath({ sort: 'rating' })} />
          <RankedList title="Most reviewed" courts={rows.mostReviewed} loading={loading} seeAllTo={searchPath({ sort: 'reviews' })} />
        </div>
      )}

      <DiscoverySection onSignUp={onSignUp} />
    </div>
  );
}
