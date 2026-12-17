import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import CourtCard from '../Court/CourtCard';
import { SkeletonCard, StateBlock } from '../ui';

const SKELETONS = 4;

export default function CourtCarousel({ title, courts, variant, seeAllTo, loading = false }) {
  const trackRef = useRef(null);
  const titleId = useId();
  const [edges, setEdges] = useState({ start: true, end: true });

  const updateEdges = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft <= 1, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 1 });
  }, []);

  useEffect(() => {
    updateEdges();
    window.addEventListener('resize', updateEdges);
    return () => window.removeEventListener('resize', updateEdges);
  }, [updateEdges, courts, loading]);

  const scroll = (direction) => {
    const el = trackRef.current;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({ left: direction * el.clientWidth * 0.9, behavior: reduceMotion ? 'auto' : 'smooth' });
  };

  const showEmpty = !loading && courts.length === 0;
  const scrollable = !loading && !(edges.start && edges.end);

  return (
    <section className="home-section" aria-labelledby={titleId}>
      <div className="home-section__head">
        <h2 id={titleId} className="home-section__title">{title}</h2>
        <div className="home-section__actions">
          {seeAllTo && <Link to={seeAllTo} className="ryc-btn ryc-btn--ghost">See all</Link>}
          {scrollable && (
            <>
              <button type="button" className="ryc-btn ryc-btn--secondary ryc-btn--icon" onClick={() => scroll(-1)}
                disabled={edges.start} aria-label={`Scroll ${title} back`}>
                <i className="bi bi-chevron-left" aria-hidden="true" />
              </button>
              <button type="button" className="ryc-btn ryc-btn--secondary ryc-btn--icon" onClick={() => scroll(1)}
                disabled={edges.end} aria-label={`Scroll ${title} forward`}>
                <i className="bi bi-chevron-right" aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      </div>

      {showEmpty ? (
        <StateBlock variant="empty" title="No courts yet" message="Be the first to add and review a court." />
      ) : (
        <ul className="court-row" ref={trackRef} onScroll={updateEdges} aria-busy={loading || undefined}>
          {loading
            ? Array.from({ length: SKELETONS }, (_, i) => <li key={i} className="court-row__item"><SkeletonCard /></li>)
            : courts.map((court) => (
              <li key={court.id} className="court-row__item">
                <CourtCard court={court} variant={variant} />
              </li>
            ))}
        </ul>
      )}
    </section>
  );
}
