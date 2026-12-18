import React, { useState } from 'react';
import CourtSearchDiscovery from '../Discovery/CourtSearchDiscovery';
import { useAuth } from '../../context/AuthContext';

// onSignUp opens the register modal; App passes it. Without it the sign-up button is hidden.
export default function DiscoverySection({ onSignUp }) {
  const { user, isAdmin } = useAuth();
  const [open, setOpen] = useState(false);

  let intro = 'Search courts around an address or coordinates. Sign up to suggest courts we are missing.';
  if (isAdmin) intro = 'Search existing courts, suggest new ones, or discover courts with Google Places.';
  else if (user) intro = 'Search courts around an address or coordinates, and suggest courts we are missing.';

  return (
    <section className="ryc-card home-discovery" aria-labelledby="home-discovery-title">
      <div className="home-discovery__head">
        <h2 id="home-discovery-title">{isAdmin ? 'Court discovery' : 'Search by location'}</h2>
        <p className="home-discovery__intro">{intro}</p>
      </div>

      {open ? (
        <CourtSearchDiscovery />
      ) : (
        <div className="home-discovery__actions">
          <button type="button" className="ryc-btn ryc-btn--ghost" onClick={() => setOpen(true)}>
            {isAdmin ? 'Open admin tools' : 'Search by location'}
          </button>
          {!user && onSignUp && (
            <button type="button" className="ryc-btn ryc-btn--text" onClick={onSignUp}>Sign up</button>
          )}
        </div>
      )}
    </section>
  );
}
