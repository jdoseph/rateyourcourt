import React from 'react';
import { Link } from 'react-router-dom';
import { ALLOWED_SPORTS } from '../../constants';
import './AboutUs.css';

const SPORT_EMOJI = { Tennis: '🎾', Pickleball: '🥒', Basketball: '🏀', Volleyball: '🏐', Badminton: '🏸', Padel: '🎯' };

const OFFERS = [
  { icon: 'bi-map', title: 'Court Discovery', text: 'Find courts for tennis, pickleball, volleyball, basketball, badminton, and padel in your area using our advanced search and location-based discovery.' },
  { icon: 'bi-star', title: 'Community Reviews', text: 'Read honest reviews from fellow players and share your own experiences to help build a trusted community resource.' },
  { icon: 'bi-phone', title: 'Progressive Web App', text: 'Install our app on your mobile device or desktop for quick access to court information wherever you go.' },
  { icon: 'bi-patch-check', title: 'Data Verification', text: 'Help us maintain accurate court information through our community-driven verification system.' },
];

const STEPS = [
  ['Search', 'Use our smart search to find courts by location, sport type, or specific features'],
  ['Discover', 'Browse detailed court information including photos, ratings, and amenities'],
  ['Review', 'Share your experience and help other players make informed decisions'],
  ['Connect', 'Build a community of sports enthusiasts in your area'],
];

// onSignUp opens the register modal; App passes it. Without it the phrase renders as plain text.
export default function AboutUs({ onSignUp }) {
  return (
    <div className="ryc-page">
      <article className="ryc-card about">
        <Link to="/" className="about__back">
          <i className="bi bi-arrow-left" aria-hidden="true" /> Back to Home
        </Link>

        <h1 className="about__title">About Rate Your Court</h1>

        <section className="about__section">
          <h2>My Mission</h2>
          <p>
            Hi, I’m Joseph, and I started Rate Your Court because I wanted to make it easier for athletes and sports lovers like you to
            find the best "courts" to play. Whether it’s your next favorite tennis court, a great pickleball spot,
            a hidden basketball gem, or any other sports facility, my goal is to connect you with the courts that
            make your game better. I’d love for you to share your experiences, discover new spots, and be part of a
            community that loves to play as much as I do.
          </p>
        </section>

        <section className="about__section">
          <h2>What We Offer</h2>
          <div className="about__offers">
            {OFFERS.map(({ icon, title, text }) => (
              <div key={title} className="about__offer">
                <h3><i className={`bi ${icon}`} aria-hidden="true" /> {title}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="about__section">
          <h2>How It Works</h2>
          <ol className="about__steps">
            {STEPS.map(([step, text]) => <li key={step}><strong>{step}:</strong> {text}</li>)}
          </ol>
        </section>

        <section className="about__section">
          <h2>Supported Sports</h2>
          <ul className="about__sports">
            {ALLOWED_SPORTS.map((sport) => (
              <li key={sport} className="ryc-chip ryc-chip--info">
                <span aria-hidden="true">{SPORT_EMOJI[sport] || '🏟️'}</span> {sport}
              </li>
            ))}
          </ul>
        </section>

        <section className="about__section">
          <h2>Get Started</h2>
          <p>
            Ready to find your perfect court? Start by <Link to="/search?show=all">searching for courts</Link> in your area, or{' '}
            {onSignUp
              ? <button type="button" className="about__link-button" onClick={onSignUp}>create an account</button>
              : 'create an account'}{' '}
            to unlock additional features like saving favorite courts and leaving reviews.
          </p>
        </section>

        <section className="about__section">
          <h2>Contact Me</h2>
          <p>
            Have any questions, suggestions, or feedback? I’d love to hear from you!
            Reach out via <a href="https://instagram.com/jdoseph" target="_blank" rel="noopener noreferrer">jdoseph</a> on
            Instagram or <a href="mailto:jdoseph02@gmail.com">email me</a>.
          </p>
        </section>
      </article>
    </div>
  );
}
