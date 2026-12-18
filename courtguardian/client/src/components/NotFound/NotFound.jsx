import React from 'react';
import { Link } from 'react-router-dom';
import { StateBlock } from '../ui';
import './NotFound.css';

// Catch-all route: unknown URLs land here instead of silently bouncing to the home page.
export default function NotFound() {
  return (
    <div className="ryc-page not-found">
      <StateBlock
        variant="empty"
        fuzz="sad"
        headingLevel={1}
        title="That court went out of bounds"
        message="We couldn't find this page. The link may be old or mistyped."
        action={(
          <>
            <Link to="/search?show=all" className="ryc-btn">Back to search</Link>
            <Link to="/" className="ryc-btn ryc-btn--text">Go home</Link>
          </>
        )}
      />
    </div>
  );
}
