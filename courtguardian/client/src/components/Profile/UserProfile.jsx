import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Profile from './Profile';
import AccountSettings from './AccountSettings';
import YourRatings from './YourRatings';
import SavedCourts from './SavedCourts';
import MySuggestions from './MySuggestions';
import AdminPanel from './AdminPanel';
import Avatar from './Avatar';
import { StateBlock } from '../ui';
import { useAuth } from '../../context/AuthContext';
import './Profile.css';

const SECTIONS = [
  { id: 'profile', label: 'Profile', icon: 'bi-person', Component: Profile },
  { id: 'settings', label: 'Account Settings', icon: 'bi-gear', Component: AccountSettings },
  { id: 'ratings', label: 'Your Ratings', icon: 'bi-star', Component: YourRatings },
  { id: 'saved', label: 'Saved Courts', icon: 'bi-bookmark', Component: SavedCourts },
  { id: 'suggestions', label: 'My Suggestions', icon: 'bi-lightbulb', Component: MySuggestions },
];
const ADMIN_SECTION = { id: 'admin', label: 'Admin Panel', icon: 'bi-shield-check', Component: AdminPanel, admin: true };

// Reads everything from useAuth(); App's user/onLogout/onUserUpdate props are no longer needed.
export default function UserProfile() {
  const { user, loading, isAdmin, isModerator, setUser, signOut } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  if (loading) return <div className="ryc-page"><StateBlock variant="loading" /></div>;

  if (!user) {
    return (
      <div className="ryc-page">
        <StateBlock title="Please log in to view your profile." message="Sign in from the top bar to see your ratings, saved courts and settings." />
      </div>
    );
  }

  const sections = isModerator
    ? [...SECTIONS, { ...ADMIN_SECTION, label: isAdmin ? 'Admin Panel' : 'Moderation' }]
    : SECTIONS;
  const active = sections.find((s) => s.id === searchParams.get('section')) || sections[0];
  const ActiveSection = active.Component;

  const handleLogout = () => {
    signOut();
    navigate('/');
  };

  return (
    <div className="ryc-page">
      <div className="pf-header">
        <Avatar username={user.username} colors={user.avatar_colors} size={72} />
        <div className="pf-header__info">
          <div className="pf-header__name-row">
            <h1 className="pf-header__name">{user.username}</h1>
            {isModerator && <span className="ryc-chip ryc-chip--warn">{isAdmin ? 'Admin' : 'Moderator'}</span>}
          </div>
          <p className="pf-header__email">{user.email}</p>
        </div>
        <button type="button" className="ryc-btn ryc-btn--secondary" onClick={handleLogout}>
          <i className="bi bi-box-arrow-right" aria-hidden="true" />
          Log out
        </button>
      </div>

      <div className="pf-layout">
        <nav className="ryc-card pf-nav" aria-label="Profile sections">
          <ul className="pf-nav__list">
            {sections.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className={`pf-nav__link${item.admin ? ' pf-nav__link--admin' : ''}`}
                  aria-current={active.id === item.id ? 'page' : undefined}
                  onClick={() => setSearchParams({ section: item.id })}
                >
                  <i className={`bi ${item.icon}`} aria-hidden="true" />
                  {item.label}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <section className="ryc-card pf-main">
          <ActiveSection user={user} onUserUpdate={setUser} onLogout={handleLogout} />
        </section>
      </div>
    </div>
  );
}
