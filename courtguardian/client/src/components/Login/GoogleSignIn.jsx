import React from 'react';
import { GoogleLogin } from '@react-oauth/google';
import { ApiError, apiFetch } from '../../api';

export const GOOGLE_CLIENT_ID = process.env.REACT_APP_GOOGLE_CLIENT_ID;

// Must render inside GoogleOAuthProvider (App.js mounts it when GOOGLE_CLIENT_ID is set).
export default function GoogleSignIn({ onAuthenticated, onError }) {
  if (!GOOGLE_CLIENT_ID) return null;

  const handleSuccess = async ({ credential }) => {
    try {
      const data = await apiFetch('/auth/google', { method: 'POST', body: { credential }, auth: false });
      onAuthenticated(data);
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Could not sign in with Google. Check your connection and try again.');
    }
  };

  return (
    <div className="auth-google">
      <div className="auth-divider"><span>or</span></div>
      <GoogleLogin
        onSuccess={handleSuccess}
        onError={() => onError('Google sign-in was cancelled or failed.')}
        theme="outline"
        size="large"
        width={260}
        text="continue_with"
        shape="pill"
      />
    </div>
  );
}
