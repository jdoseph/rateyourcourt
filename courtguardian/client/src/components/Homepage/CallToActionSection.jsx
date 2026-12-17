import React from 'react';
import { Link } from 'react-router-dom';

export default function CallToActionSection() {
  return (
    <section className="ryc-card home-cta">
      <h2 className="home-cta__title">Join the Community!</h2>
      <p className="home-cta__text">Help others find amazing courts and discover your next favorite place to play.</p>
      <Link to="/about" className="ryc-btn ryc-btn--primary">Learn More About Us</Link>
    </section>
  );
}
