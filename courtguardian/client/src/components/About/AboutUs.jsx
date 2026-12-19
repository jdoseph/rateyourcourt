import React from 'react';
import { Link } from 'react-router-dom';
import { ALLOWED_SPORTS } from '../../constants';
import { Fuzz } from '../ui';
import { useAuth } from '../../context/AuthContext';
import './AboutUs.css';

const sportList = `${ALLOWED_SPORTS.slice(0, -1).join(', ').toLowerCase()} and ${ALLOWED_SPORTS.at(-1).toLowerCase()}`;

// onSignUp opens the register modal; App passes it. Without it the phrase renders as plain text.
export default function AboutUs({ onSignUp }) {
  const { user } = useAuth();
  const invite = !user && onSignUp;
  return (
    <article className="ryc-page about">
      <header className="about__hero">
        <Fuzz mood="wink" size={140} />
        <h1>About Rate Your Court</h1>
        <p className="about__lede">A small, player-run guide to the courts worth your next game.</p>
      </header>

      <section className="ryc-card about__section" aria-labelledby="about-why">
        <h2 id="about-why">Why it exists</h2>
        <p>
          Hi, I’m Joseph. I started Rate Your Court because finding a good court to play on was harder than it
          should be. This site collects what players know about the courts near them, so your next game is on a
          surface worth the drive.
        </p>
      </section>

      <section className="ryc-card about__section" aria-labelledby="about-how">
        <h2 id="about-how">How it works</h2>
        <p>
          <Link to="/search?show=all">Search</Link> by name, state or sport, or look around your location. Each
          court page lists its surface, court count, lights and hours, with ratings and reviews from people who
          have played there. If a detail is missing, you can add it, and other players verify it.
        </p>
        <p>
          It covers {sportList}.{!user && ' To save courts and write reviews, create an account.'}
        </p>
        {invite && <button type="button" className="ryc-btn about__cta" onClick={onSignUp}>Create account</button>}
      </section>

      <section className="ryc-card about__section" aria-labelledby="about-contact">
        <h2 id="about-contact">Contact</h2>
        <p>
          Questions, suggestions or a court we got wrong? Message{' '}
          <a href="https://instagram.com/jdoseph" target="_blank" rel="noopener noreferrer">jdoseph</a> on Instagram
          or <a href="mailto:jdoseph02@gmail.com">send an email</a>.
        </p>
      </section>
    </article>
  );
}
