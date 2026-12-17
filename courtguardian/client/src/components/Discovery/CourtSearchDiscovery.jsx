import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import SearchCourts from './SearchCourts';
import SuggestCourt from './SuggestCourt';
import DiscoverCourts from './DiscoverCourts';
import './Discovery.css';

const openLogin = () => window.dispatchEvent(new CustomEvent('auth:open', { detail: 'login' }));

export default function CourtSearchDiscovery() {
  const { user, isAdmin } = useAuth();
  const [mode, setMode] = useState('search');

  const modes = [
    { id: 'search', label: 'Search' },
    ...(user ? [{ id: 'suggest', label: 'Suggest a court' }] : []),
    ...(isAdmin ? [{ id: 'discover', label: 'Discover (admin)' }] : []),
  ];
  // Falls back to search if the user logs out while on a gated mode.
  const active = modes.some((m) => m.id === mode) ? mode : 'search';

  return (
    // The home page section around this supplies the heading.
    <div className="disc-panel">
      <div className="ryc-tabs disc-modes" role="group" aria-label="Mode">
        {modes.map((m) => (
          <button key={m.id} type="button" aria-pressed={active === m.id} onClick={() => setMode(m.id)}>
            {m.label}
          </button>
        ))}
        {!user && <button type="button" onClick={openLogin}>Log in to suggest a court</button>}
      </div>

      {active === 'search' && <SearchCourts />}
      {active === 'suggest' && <SuggestCourt />}
      {active === 'discover' && <DiscoverCourts />}
    </div>
  );
}
