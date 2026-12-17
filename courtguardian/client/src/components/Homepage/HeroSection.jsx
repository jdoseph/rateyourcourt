import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../../context/ToastContext';
import SearchForm from './SearchForm';
import { searchPath } from './searchFilters';

const QUICK_SEARCHES = ['Tennis Park', 'Pickleball Courts', 'Beach Volleyball'];

export default function HeroSection() {
  const navigate = useNavigate();
  const { showError } = useToast();
  const [locating, setLocating] = useState(false);

  const findNearMe = () => {
    if (!navigator.geolocation) {
      showError("Your browser can't share your location. Search by name or state instead.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        navigate(searchPath({ lat: coords.latitude, lng: coords.longitude }));
      },
      (err) => {
        setLocating(false);
        showError(err.code === err.PERMISSION_DENIED
          ? 'Location access is blocked. Allow it in your browser settings to find courts near you.'
          : "Couldn't get your location. Try again or search by name or state.");
      },
      { timeout: 10000, maximumAge: 300000 },
    );
  };

  return (
    <section className="home-hero" aria-labelledby="home-hero-title">
      <div className="home-hero__inner">
        <img className="home-hero__logo" src="/single-line-logo.svg" alt="RYC - Rate Your Courts" />
        <h1 id="home-hero-title" className="home-hero__title">Find a court worth playing on</h1>
        <p className="home-hero__subtitle">Discover and review sports courts in your community</p>

        <SearchForm />

        <div className="home-hero__actions">
          <button
            type="button"
            className="ryc-btn ryc-btn--secondary"
            onClick={findNearMe}
            disabled={locating}
          >
            <i className="bi bi-geo-alt" aria-hidden="true" />
            {locating ? 'Finding you…' : 'Near me'}
          </button>
          <div className="home-hero__quick" role="group" aria-label="Quick searches">
            {QUICK_SEARCHES.map((q) => (
              <button key={q} type="button" className="ryc-chip" onClick={() => navigate(searchPath({ q }))}>
                {q}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
