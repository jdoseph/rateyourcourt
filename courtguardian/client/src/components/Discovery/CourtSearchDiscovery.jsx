import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import SearchCourts from './SearchCourts';
import SuggestCourt from './SuggestCourt';
import DiscoverCourts from './DiscoverCourts';
import './Discovery.css';

export default function CourtSearchDiscovery() {
  const { user, isAdmin } = useAuth();
  const [mode, setMode] = useState('search');

  const modes = [
    { id: 'search', label: 'Search courts', icon: 'bi-search' },
    ...(user ? [{ id: 'suggest', label: 'Suggest a court', icon: 'bi-lightbulb' }] : []),
    ...(isAdmin ? [{ id: 'discover', label: 'Admin discovery', icon: 'bi-globe' }] : []),
  ];
  // Falls back to search if the user logs out while on a gated mode.
  const active = modes.some((m) => m.id === mode) ? mode : 'search';

  return (
    <section className="ryc-card disc-panel" aria-labelledby="disc-title">
      <h2 id="disc-title" className="disc-panel__title">Court search &amp; discovery</h2>

      <div className="disc-modes" role="group" aria-label="Mode">
        {modes.map((m) => (
          <button
            key={m.id}
            type="button"
            className="ryc-chip disc-mode"
            aria-pressed={active === m.id}
            onClick={() => setMode(m.id)}
          >
            <i className={`bi ${m.icon}`} aria-hidden="true" /> {m.label}
          </button>
        ))}
        {!user && (
          <Link to="/login" className="ryc-chip disc-mode">
            <i className="bi bi-box-arrow-in-right" aria-hidden="true" /> Log in to suggest courts
          </Link>
        )}
      </div>

      {active === 'search' && <SearchCourts />}
      {active === 'suggest' && <SuggestCourt />}
      {active === 'discover' && <DiscoverCourts />}
    </section>
  );
}
