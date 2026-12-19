import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useToast } from '../../context/ToastContext';
import { Fuzz } from '../ui';
import SearchForm from './SearchForm';
import { searchPath } from './searchFilters';

const QUICK_SPORTS = ['Tennis', 'Pickleball', 'Basketball'];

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
      <Fuzz mood="happy" size={150} className="home-hero__fuzz" />
      <div className="home-hero__text">
        <h1 id="home-hero-title">Find a court worth playing on.</h1>
        <p className="home-hero__lede">Ratings and notes from people who play there.</p>
      </div>

      <SearchForm>
        <nav className="home-hero__quick" aria-label="Quick searches">
          <button type="button" className="ryc-chip home-hero__link" onClick={findNearMe} disabled={locating}>
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
              <path d="M14 2 2 7.2l5.2 1.6L8.8 14z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
            </svg>
            {locating ? 'Finding you…' : 'Near me'}
          </button>
          {QUICK_SPORTS.map((sport) => (
            <Link key={sport} to={searchPath({ sport })} className="ryc-chip home-hero__link">{sport}</Link>
          ))}
        </nav>
      </SearchForm>
    </section>
  );
}
