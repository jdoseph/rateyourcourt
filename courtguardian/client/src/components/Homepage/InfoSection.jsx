import React from 'react';

const ITEMS = [
  { icon: 'bi-star', title: 'Rate Courts You Play', text: 'Share your honest reviews to help others find great courts in your area.' },
  { icon: 'bi-shield-lock', title: 'Anonymous & Trusted', text: 'Your privacy is protected while providing genuine feedback to the community.' },
  { icon: 'bi-geo-alt', title: 'Discover New Courts', text: 'Find the best courts near you or when traveling to new places.' },
];

export default function InfoSection() {
  return (
    <section className="home-info" aria-label="Why Rate Your Court">
      {ITEMS.map(({ icon, title, text }) => (
        <div key={title} className="home-info__item">
          <span className="home-info__icon"><i className={`bi ${icon}`} aria-hidden="true" /></span>
          <h3 className="home-info__title">{title}</h3>
          <p className="home-info__text">{text}</p>
        </div>
      ))}
    </section>
  );
}
