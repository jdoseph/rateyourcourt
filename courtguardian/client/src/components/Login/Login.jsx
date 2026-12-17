import React, { useState } from 'react';
import { ApiError, apiFetch } from '../../api';
import GoogleSignIn from './GoogleSignIn';

export default function Login({ onAuthenticated }) {
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    if (error) setError(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const data = await apiFetch('/auth/login', { method: 'POST', body: form, auth: false });
      onAuthenticated(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Login failed. Check your connection and try again.');
      setLoading(false);
    }
  };

  return (
    <>
      <form onSubmit={handleSubmit}>
        {error && <div className="auth-error" role="alert">{error}</div>}

        <div className="ryc-field">
          <label className="ryc-label" htmlFor="login-email">Email</label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            className="ryc-input"
            value={form.email}
            onChange={handleChange}
            required
          />
        </div>

        <div className="ryc-field">
          <label className="ryc-label" htmlFor="login-password">Password</label>
          <input
            id="login-password"
            name="password"
            type="password"
            autoComplete="current-password"
            className="ryc-input"
            value={form.password}
            onChange={handleChange}
            required
          />
        </div>

        <button type="submit" className="ryc-btn ryc-btn--primary auth-submit" disabled={loading}>
          {loading ? 'Logging in…' : 'Log in'}
        </button>
      </form>
      <GoogleSignIn onAuthenticated={onAuthenticated} onError={setError} />
    </>
  );
}
