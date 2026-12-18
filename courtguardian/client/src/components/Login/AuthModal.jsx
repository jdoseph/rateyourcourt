import React from 'react';
import Modal from 'react-bootstrap/Modal';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import AuthForm from './AuthForm';
import Fuzz from '../ui/Fuzz';
import './Login.css';

const COPY = {
  login: { title: 'Log in', lead: 'Welcome back.', switchText: 'New here?', switchLabel: 'Create an account', other: 'register' },
  register: { title: 'Create account', lead: 'Rate courts, save favourites and post live conditions.', switchText: 'Already have an account?', switchLabel: 'Log in', other: 'login' },
};

// mode: 'login' | 'register'. One modal so the two can switch without closing.
export default function AuthModal({ show, mode, onModeChange, onHide }) {
  const { signIn, refreshUser } = useAuth();
  const { showSuccess } = useToast();
  const copy = COPY[mode] || COPY.login;

  // Server returns { token, user } for login, register and Google.
  const handleAuthenticated = ({ token, user }) => {
    signIn(token, user);
    refreshUser(); // the auth payload is a subset of the full profile
    onHide();
    if (mode === 'login') showSuccess(`Welcome back, ${user.username}`);
    else showSuccess(`Welcome, ${user.username}`, 'Your account is ready.');
  };

  return (
    <Modal show={show} onHide={onHide} centered aria-labelledby="auth-modal-title" className="auth-modal">
      <Modal.Header closeButton closeLabel="Close">
        <div className="auth-head">
          <Fuzz variant="mark" size={52} className="auth-head__fuzz" />
          <Modal.Title id="auth-modal-title" as="h2">{copy.title}</Modal.Title>
          <p className="auth-lead">{copy.lead}</p>
        </div>
      </Modal.Header>
      <Modal.Body>
        {/* key resets the form when switching modes */}
        <AuthForm key={mode} mode={mode} onAuthenticated={handleAuthenticated} />
        <p className="auth-switch">
          {copy.switchText}{' '}
          <button type="button" className="auth-switch__link" onClick={() => onModeChange(copy.other)}>
            {copy.switchLabel}
          </button>
        </p>
      </Modal.Body>
    </Modal>
  );
}
