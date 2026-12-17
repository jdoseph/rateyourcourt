import React, { useState } from 'react';
import CourtSearchDiscovery from '../Discovery/CourtSearchDiscovery';
import { useAuth } from '../../context/AuthContext';

const FEATURES = [
  { icon: 'bi-search', title: 'Location-Based Search', text: 'Find courts near you using location coordinates and filter by sport type and distance.' },
  { icon: 'bi-lightbulb', title: 'Suggest New Courts', text: "Know of a court that's not in our database? Suggest it and help grow our community." },
  { icon: 'bi-map', title: 'Google Places Discovery', text: "Admin-only: Automatically discover new courts using Google's comprehensive database.", adminOnly: true },
  { icon: 'bi-patch-check', title: 'Quality Assurance', text: 'All courts are verified and maintained to ensure accuracy and relevance.' },
];

// onSignUp opens the register modal; App passes it. Without it the sign-up button is hidden.
export default function DiscoverySection({ onSignUp }) {
  const { user, isAdmin } = useAuth();
  const [open, setOpen] = useState(false);

  let intro = 'Search for courts by location. Sign up to suggest courts and unlock advanced features.';
  if (isAdmin) intro = 'Search existing courts, suggest new ones, or discover courts using Google Places API.';
  else if (user) intro = 'Search for courts by location, suggest new courts, and help grow our community.';

  return (
    <section className="home-discovery" aria-labelledby="home-discovery-title">
      <div className="home-discovery__head">
        <h2 id="home-discovery-title" className="home-discovery__title">
          {isAdmin ? 'Court Discovery & Management' : 'Advanced Court Search'}
        </h2>
        <p className="home-discovery__intro">{intro}</p>

        {!open && (
          <div className="home-discovery__actions">
            <button type="button" className="ryc-btn ryc-btn--primary" onClick={() => setOpen(true)}>
              <i className={`bi ${isAdmin ? 'bi-map' : 'bi-search'}`} aria-hidden="true" />
              {isAdmin ? 'Open Admin Tools' : 'Search Courts'}
            </button>
            {!user && onSignUp && (
              <button type="button" className="ryc-btn ryc-btn--secondary" onClick={onSignUp}>
                Sign Up for More Features
              </button>
            )}
          </div>
        )}
      </div>

      {open && <div className="home-discovery__tool"><CourtSearchDiscovery /></div>}

      <div className="home-discovery__features">
        {FEATURES.filter((f) => !f.adminOnly || isAdmin).map(({ icon, title, text }) => (
          <div key={title} className="ryc-card home-discovery__feature">
            <span className="home-info__icon"><i className={`bi ${icon}`} aria-hidden="true" /></span>
            <h3 className="home-info__title">{title}</h3>
            <p className="home-info__text">{text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
