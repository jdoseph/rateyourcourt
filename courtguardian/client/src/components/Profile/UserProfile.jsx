import React, { useEffect, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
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
  { id: 'profile', label: 'Overview', Component: Profile },
  { id: 'saved', label: 'Saved', Component: SavedCourts },
  { id: 'ratings', label: 'Ratings', Component: YourRatings },
  { id: 'suggestions', label: 'Suggestions', Component: MySuggestions },
  { id: 'settings', label: 'Settings', Component: AccountSettings },
];
const ADMIN_SECTION = { id: 'admin', label: 'Admin', Component: AdminPanel };

const openLogin = () => window.dispatchEvent(new CustomEvent('auth:open', { detail: 'login' }));

// Reads everything from useAuth(); App's user/onLogout/onUserUpdate props are no longer needed.
export default function UserProfile() {
  const { user, loading, isAdmin, isModerator, setUser, signOut } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const tabsRef = useRef(null);
  const sectionParam = searchParams.get('section');

  // Scroll the selected pill into the middle of the (horizontally scrolling) tab strip without moving the page.
  useEffect(() => {
    const list = tabsRef.current;
    const tab = list?.querySelector('[aria-current="page"]');
    if (tab) list.scrollLeft = tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2;
  }, [sectionParam, user, isModerator]);

  if (loading) return <div className="ryc-page"><StateBlock variant="loading" title="Loading your profile" headingLevel={1} /></div>;

  if (!user) {
    return (
      <div className="ryc-page">
        <StateBlock
          title="Log in to see your profile"
          message="Your ratings, saved courts and settings live here."
          headingLevel={1}
          action={<button type="button" className="ryc-btn" onClick={openLogin}>Log in</button>}
        />
      </div>
    );
  }

  const sections = isModerator
    ? [...SECTIONS, { ...ADMIN_SECTION, label: isAdmin ? 'Admin' : 'Moderation' }]
    : SECTIONS;
  const active = sections.find((s) => s.id === searchParams.get('section')) || sections[0];
  const ActiveSection = active.Component;

  const handleLogout = () => {
    signOut();
    navigate('/');
  };

  const created = new Date(user.created_at);
  const memberSince = user.created_at && !Number.isNaN(created.getTime())
    ? created.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
    : '';

  return (
    <div className="ryc-page pf">
      <header className="pf-header">
        <Avatar username={user.username} colors={user.avatar_colors} className="pf-avatar--lg" />
        <div className="pf-header__info">
          <h1 className="pf-header__name">{user.username}</h1>
          {user.email && <p className="ryc-meta pf-header__meta">{user.email}</p>}
          {(memberSince || isModerator) && (
            <p className="ryc-meta pf-header__since">
              {memberSince && <span>Member since {memberSince}</span>}
              {isModerator && <span className="ryc-chip">{isAdmin ? 'Admin' : 'Moderator'}</span>}
            </p>
          )}
        </div>
        <div className="pf-header__actions">
          <Link className="ryc-btn ryc-btn--ghost" to={`/players/${encodeURIComponent(user.username)}`}>View public profile</Link>
        </div>
      </header>

      <nav aria-label="Profile sections">
        <ul className="ryc-tabs pf-tabs" ref={tabsRef}>
          {sections.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                aria-current={active.id === item.id ? 'page' : undefined}
                onClick={() => setSearchParams({ section: item.id })}
              >
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <section className="pf-main" aria-label={active.label}>
        <ActiveSection user={user} onUserUpdate={setUser} onLogout={handleLogout} />
      </section>
    </div>
  );
}
