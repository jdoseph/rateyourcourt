import React, { Suspense, lazy, useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, NavLink, Navigate, useParams } from 'react-router-dom';
import { GoogleOAuthProvider } from '@react-oauth/google';
import Navbar from 'react-bootstrap/Navbar';
import Nav from 'react-bootstrap/Nav';
import AuthModal from './components/Login/AuthModal';
import UserMenu from './components/Login/UserMenu';
import { GOOGLE_CLIENT_ID } from './components/Login/GoogleSignIn';
import PWAInstallBanner from './components/PWA/PWAInstallBanner';
import OfflineIndicator from './components/PWA/OfflineIndicator';
import UpdatePrompt from './components/PWA/UpdatePrompt';
import { StateBlock } from './components/ui';
import { useAuth } from './context/AuthContext';
import { useTheme } from './context/ThemeContext';
import './AppShell.css';

const HomePage = lazy(() => import('./components/Homepage/HomePage'));
const SearchResults = lazy(() => import('./components/Homepage/SearchResults'));
const CourtDetails = lazy(() => import('./components/Court/CourtDetails'));
const UserProfile = lazy(() => import('./components/Profile/UserProfile'));
const AboutUs = lazy(() => import('./components/About/AboutUs'));

function CourtDetailsRoute() {
  const { id } = useParams();
  return <CourtDetails courtId={id} />;
}

function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <button
      type="button"
      className="ryc-btn ryc-btn--ghost ryc-btn--icon"
      onClick={toggleTheme}
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
    >
      <i className={`bi ${theme === 'dark' ? 'bi-sun' : 'bi-moon'}`} aria-hidden="true" />
    </button>
  );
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
        <Navbar expand="md" collapseOnSelect className="ryc-nav__inner" aria-label="Main">
          <Navbar.Brand as={Link} to="/" className="ryc-nav__brand">
            <img src="/icon-logo.svg" alt="Rate Your Court home" className="ryc-nav__logo" />
          </Navbar.Brand>

          <Navbar.Collapse id="main-nav" className="ryc-nav__links">
            <Nav>
              <Nav.Link as={NavLink} to="/search?show=all" eventKey="search">Search courts</Nav.Link>
              <Nav.Link as={NavLink} to="/about" eventKey="about">About</Nav.Link>
            </Nav>
          </Navbar.Collapse>

          <div className="ryc-nav__actions">
            <ThemeToggle />
            {loading ? (
              <span className="spinner-border spinner-border-sm text-primary" role="status">
                <span className="visually-hidden">Checking sign-in…</span>
              </span>
            ) : user ? (
              <UserMenu />
            ) : (
              <>
                <button type="button" className="ryc-btn ryc-btn--ghost ryc-nav__wide" onClick={() => openAuth('login')}>
                  Log in
                </button>
                <button type="button" className="ryc-btn ryc-btn--primary ryc-nav__wide" onClick={() => openAuth('register')}>
                  Register
                </button>
                <button type="button" className="ryc-btn ryc-btn--primary ryc-nav__narrow" onClick={() => openAuth('login')}>
                  Sign in
                </button>
              </>
            )}
            <Navbar.Toggle aria-controls="main-nav" className="ryc-nav__toggle" />
          </div>
        </Navbar>
      </header>

      <main id="main" className="ryc-main" tabIndex={-1}>
        <Suspense fallback={<StateBlock variant="loading" />}>
          <Routes>
            <Route path="/" element={<HomePage onSignUp={() => openAuth('register')} />} />
            <Route path="/search" element={<SearchResults />} />
            <Route path="/courts/:id" element={<CourtDetailsRoute />} />
            <Route path="/profile" element={<UserProfile />} />
            <Route path="/about" element={<AboutUs onSignUp={() => openAuth('register')} />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>

      <footer className="ryc-footer">
        <nav className="ryc-footer__links" aria-label="Footer">
          <Link to="/search?show=all">Search courts</Link>
          <Link to="/about">About</Link>
        </nav>
        <p className="ryc-footer__credit">
          Developed by <a href="https://instagram.com/jdoseph" target="_blank" rel="noopener noreferrer">Joseph Do</a>
          {' '}© {new Date().getFullYear()}
        </p>
      </footer>

      <AuthModal
        show={authModal.show}
        mode={authModal.mode}
        onModeChange={openAuth}
        onHide={() => setAuthModal((m) => ({ ...m, show: false }))}
      />

      <OfflineIndicator />
      <div className="ryc-pwa-stack">
        <UpdatePrompt />
        <PWAInstallBanner />
      </div>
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
