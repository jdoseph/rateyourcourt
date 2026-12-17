import React from 'react';
import Modal from 'react-bootstrap/Modal';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Login from './Login';
import Register from './Register';
import './Login.css';

// mode: 'login' | 'register'. One modal so the two forms can link to each other.
export default function AuthModal({ show, mode, onModeChange, onHide }) {
  const { signIn, refreshUser } = useAuth();
  const { showSuccess } = useToast();
  const isLogin = mode === 'login';

  // Server returns { token, user } for login, register and Google.
  const handleAuthenticated = ({ token, user }) => {
    signIn(token, user);
    refreshUser(); // the auth payload is a subset of the full profile
    onHide();
    showSuccess(isLogin ? `Welcome back, ${user.username}!` : `Welcome, ${user.username}! Your account is ready.`);
  };

  return (
    <Modal show={show} onHide={onHide} centered aria-labelledby="auth-modal-title" className="auth-modal">
      <Modal.Header closeButton closeLabel="Close">
        <Modal.Title id="auth-modal-title" as="h2">{isLogin ? 'Log in' : 'Create account'}</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {isLogin
          ? <Login onAuthenticated={handleAuthenticated} />
          : <Register onAuthenticated={handleAuthenticated} />}
        <p className="auth-switch">
          {isLogin ? "Don't have an account?" : 'Already have an account?'}{' '}
          <button type="button" className="auth-switch__link" onClick={() => onModeChange(isLogin ? 'register' : 'login')}>
            {isLogin ? 'Create one' : 'Log in'}
          </button>
        </p>
      </Modal.Body>
    </Modal>
  );
}
