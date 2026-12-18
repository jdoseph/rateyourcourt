import React, { Suspense, lazy, useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, NavLink, useParams } from 'react-router-dom';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { createPortal } from 'react-dom';
import Dropdown from 'react-bootstrap/Dropdown';
import AuthModal from './components/Login/AuthModal';
import UserMenu from './components/Login/UserMenu';
import { GOOGLE_CLIENT_ID } from './components/Login/GoogleSignIn';
import PWAInstallBanner from './components/PWA/PWAInstallBanner';
import OfflineIndicator from './components/PWA/OfflineIndicator';
import UpdatePrompt from './components/PWA/UpdatePrompt';
import { Fuzz, StateBlock } from './components/ui';
import { useAuth } from './context/AuthContext';
import { useTheme } from './context/ThemeContext';
import './AppShell.css';

const HomePage = lazy(() => import('./components/Homepage/HomePage'));
const SearchResults = lazy(() => import('./components/Homepage/SearchResults'));
const CourtDetails = lazy(() => import('./components/Court/CourtDetails'));
const UserProfile = lazy(() => import('./components/Profile/UserProfile'));
const PublicProfile = lazy(() => import('./components/Profile/PublicProfile'));
const AboutUs = lazy(() => import('./components/About/AboutUs'));
const NotFound = lazy(() => import('./components/NotFound/NotFound'));

function CourtDetailsRoute() {
  const { id } = useParams();
  // key: remount per court so no state (conditions form, in-flight fetches) carries over from the last one.
  return <CourtDetails key={id} courtId={id} />;
}

// Inline icons: the shell must not depend on the icon font loading.
const Icon = ({ d }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);
const SUN = 'M12 4V2M12 22v-2M4 12H2M22 12h-2M5.6 5.6 4.2 4.2M19.8 19.8l-1.4-1.4M5.6 18.4l-1.4 1.4M19.8 4.2l-1.4 1.4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z';
const MOON = 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z';
const MENU = 'M4 7h16M4 12h16M4 17h16';

function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <button
      type="button"
      className="ryc-btn ryc-btn--icon"
      onClick={toggleTheme}
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
    >
      <Icon d={theme === 'dark' ? SUN : MOON} />
    </button>
  );
}

// Mobile only: About, theme and (logged out) auth actions behind one menu.
function MobileMenu({ user, onAuth }) {
  const { theme, toggleTheme } = useTheme();
  return (
    <Dropdown align="end" className="ryc-nav__menu">
      <Dropdown.Toggle variant="link" className="ryc-nav__menu-toggle" aria-label="Menu">
        <Icon d={MENU} />
      </Dropdown.Toggle>
      <Dropdown.Menu>
        <Dropdown.Item as={Link} to="/about">About</Dropdown.Item>
        <Dropdown.Item as="button" onClick={toggleTheme}>
          {theme === 'dark' ? 'Light theme' : 'Dark theme'}
        </Dropdown.Item>
        {!user && (
          <>
            <Dropdown.Divider />
            <Dropdown.Item as="button" onClick={() => onAuth('login')}>Log in</Dropdown.Item>
            <Dropdown.Item as="button" onClick={() => onAuth('register')}>Sign up</Dropdown.Item>
          </>
        )}
      </Dropdown.Menu>
    </Dropdown>
  );
}

// PWA bars render into ToastProvider's bottom-left dock so toasts stack above them instead of over them.
function DockPortal({ children }) {
  const [slot, setSlot] = useState(null);
  useEffect(() => setSlot(document.getElementById('ryc-dock-slot')), []);
  return slot ? createPortal(children, slot) : null;
}

function AppShell() {
  const { user, loading } = useAuth();
  const [authModal, setAuthModal] = useState({ show: false, mode: 'login' });
  const openAuth = (mode) => setAuthModal({ show: true, mode });

  // Any component can open the modal: window.dispatchEvent(new CustomEvent('auth:open', { detail: 'register' })).
  useEffect(() => {
    const onOpen = (e) => setAuthModal({ show: true, mode: e.detail === 'register' ? 'register' : 'login' });
    window.addEventListener('auth:open', onOpen);
    return () => window.removeEventListener('auth:open', onOpen);
  }, []);

  return (
    <>
      <a className="ryc-skip-link" href="#main">Skip to content</a>
      <header className="ryc-nav">
        <nav className="ryc-nav__inner" aria-label="Main">
          <Link to="/" className="ryc-nav__brand">
            <Fuzz variant="mark" size={30} />
            <span>Rate Your Court</span>
          </Link>
          <div className="ryc-nav__links">
            <NavLink to="/search?show=all" className="ryc-nav__link">Search</NavLink>
            <NavLink to="/about" className="ryc-nav__link ryc-nav__wide">About</NavLink>
            <span className="ryc-nav__wide"><ThemeToggle /></span>
            {loading ? (
              <span className="ryc-nav__status" role="status">
                <span className="visually-hidden">Checking sign-in…</span>
              </span>
            ) : user ? (
              <UserMenu />
            ) : (
              <>
                <button type="button" className="ryc-nav__link ryc-nav__wide" onClick={() => openAuth('login')}>
                  Log in
                </button>
                <button type="button" className="ryc-btn ryc-nav__wide" onClick={() => openAuth('register')}>
                  Sign up
                </button>
              </>
            )}
            <MobileMenu user={user} onAuth={openAuth} />
          </div>
        </nav>
      </header>
      <OfflineIndicator />

      <main id="main" className="ryc-main" tabIndex={-1}>
        <Suspense fallback={<div className="ryc-page"><StateBlock variant="loading" /></div>}>
          <Routes>
            <Route path="/" element={<HomePage onSignUp={() => openAuth('register')} />} />
            <Route path="/search" element={<SearchResults />} />
            <Route path="/courts/:id" element={<CourtDetailsRoute />} />
            <Route path="/profile" element={<UserProfile />} />
            <Route path="/players/:username" element={<PublicProfile />} />
            <Route path="/about" element={<AboutUs onSignUp={() => openAuth('register')} />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>

      <footer className="ryc-footer">
        <Fuzz variant="mark" size={28} className="ryc-footer__mark" />
        <p className="ryc-footer__line">
          Rate Your Court · <Link to="/search?show=all">Search</Link> · <Link to="/about">About</Link> · © {new Date().getFullYear()}
        </p>
      </footer>

      <AuthModal
        show={authModal.show}
        mode={authModal.mode}
        onModeChange={openAuth}
        onHide={() => setAuthModal((m) => ({ ...m, show: false }))}
      />

      <DockPortal>
        <UpdatePrompt />
        <PWAInstallBanner />
      </DockPortal>
    </>
  );
}

export default function App() {
  const app = (
    <Router>
      <AppShell />
    </Router>
  );
  return GOOGLE_CLIENT_ID ? <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>{app}</GoogleOAuthProvider> : app;
}
