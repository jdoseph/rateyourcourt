import React from 'react';
import { GoogleLogin } from '@react-oauth/google';
import { ApiError, apiFetch } from '../../api';

export const GOOGLE_CLIENT_ID = process.env.REACT_APP_GOOGLE_CLIENT_ID;

// Must render inside GoogleOAuthProvider (App.js mounts it when GOOGLE_CLIENT_ID is set).
export default function GoogleSignIn({ mode, onAuthenticated, onError }) {
  if (!GOOGLE_CLIENT_ID) return null;

  const handleSuccess = async ({ credential }) => {
    try {
      onAuthenticated(await apiFetch('/auth/google', { method: 'POST', body: { credential }, auth: false }));
    } catch (err) {
      onError(err instanceof ApiError ? err.message : "Couldn't sign in with Google. Check your connection and try again.");
    }
  };

  // width 320 fits the 390px phone sheet inside its 20px gutters.
  return (
    <div className="auth-google">
      <GoogleLogin
        onSuccess={handleSuccess}
        onError={() => onError('Google sign-in was cancelled. Try again or use your email.')}
        theme="outline"
        size="large"
        width={320}
        text={mode === 'register' ? 'signup_with' : 'continue_with'}
        shape="pill"
        logo_alignment="center"
      />
      <div className="auth-divider"><span>or with email</span></div>
    </div>
  );
}
