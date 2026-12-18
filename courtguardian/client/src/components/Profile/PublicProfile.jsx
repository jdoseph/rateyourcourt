import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiFetch } from '../../api';
import { StateBlock } from '../ui';
import { formatDate } from './formatDate';
import './Profile.css';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

export default function PublicProfile() {
  const { username } = useParams();
  const [state, setState] = useState({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: 'loading' });
    apiFetch(`/users/public/${encodeURIComponent(username)}`, { auth: false, signal: controller.signal })
      .then((data) => setState({ status: 'ready', user: data.user }))
      .catch((err) => {
        if (err.name !== 'AbortError') setState({ status: err.status === 404 ? 'missing' : 'error' });
      });
    return () => controller.abort();
  }, [username]);

  if (state.status === 'loading') return <div className="ryc-page"><StateBlock variant="loading" headingLevel={1} /></div>;
  if (state.status !== 'ready') {
    return (
      <div className="ryc-page">
        <StateBlock
          variant={state.status === 'missing' ? 'empty' : 'error'}
          headingLevel={1}
          title={state.status === 'missing' ? 'Player not found' : 'Could not load this player'}
          action={<Link className="ryc-btn ryc-btn--ghost" to="/search?show=all">Find a court</Link>}
        />
      </div>
    );
  }

  const { user } = state;
  const memberSince = formatDate(user.created_at);

  return (
    <div className="ryc-page pf">
      <header className="pf-header">
        <div className="pf-header__info">
          <h1 className="pf-header__name">{user.username}</h1>
          <p className="ryc-meta pf-header__meta">
            {memberSince && <>Member since {memberSince}</>}
            {!user.reviews_private && (
              <>
                {' · '}<span className="ryc-num">{plural(user.review_count, 'review')}</span>
                {user.average_rating != null && <> · Average given <span className="ryc-num">{user.average_rating.toFixed(1)}</span></>}
              </>
            )}
          </p>
        </div>
      </header>

      <section className="pf-main" aria-label="Reviews">
        {user.reviews_private ? (
          <p className="ryc-meta">This player keeps reviews private.</p>
        ) : user.reviews.length === 0 ? (
          <p className="ryc-meta">No reviews yet.</p>
        ) : (
          <ul className="ryc-list">
            {user.reviews.map((review) => (
              <li key={review.id} className="ryc-row pf-item">
                <div className="pf-item__main">
                  <h2 className="pf-item__title"><Link to={`/courts/${review.court_id}`}>{review.court_name}</Link></h2>
                  <p className="ryc-meta pf-item__meta">
                    <time className="ryc-num" dateTime={review.created_at}>{formatDate(review.created_at)}</time>
                  </p>
                  {review.comment && <p className="pf-item__body">{review.comment}</p>}
                </div>
                <span className="ryc-num pf-item__score">
                  {review.rating}<span className="pf-faint">/5</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
