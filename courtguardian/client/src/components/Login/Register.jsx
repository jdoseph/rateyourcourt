import React, { useState } from 'react';
import { ApiError, apiFetch } from '../../api';
import GoogleSignIn from './GoogleSignIn';

const EMPTY_FORM = { username: '', email: '', password: '', confirmPassword: '' };

// Mirrors the server rules so most mistakes are caught before submit; the server still decides.
function validateField(name, value, form) {
  switch (name) {
    case 'username':
      if (!value) return 'Username is required';
      if (value.length < 3) return 'Username must be at least 3 characters long';
      if (value.length > 50) return 'Username must be 50 characters or less';
      if (!/^[a-zA-Z0-9_-]+$/.test(value)) return 'Username can only contain letters, numbers, underscores, and hyphens';
      return null;
    case 'email':
      if (!value) return 'Email is required';
      if (value.length > 100) return 'Email must be 100 characters or less';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'Please enter a valid email address';
      return null;
    case 'password':
      if (!value) return 'Password is required';
      if (value.length < 8) return 'Password must be at least 8 characters long';
      if (value.length > 128) return 'Password must be 128 characters or less';
      if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(value)) {
        return 'Password must contain at least one uppercase letter, one lowercase letter, and one number';
      }
      return null;
    case 'confirmPassword':
      if (!value) return 'Please confirm your password';
      if (value !== form.password) return 'Passwords do not match';
      return null;
    default:
      return null;
  }
}

function validateAll(form) {
  const errors = {};
  Object.keys(form).forEach((name) => {
    const message = validateField(name, form[name], form);
    if (message) errors[name] = message;
  });
  return errors;
}

function Field({ id, label, error, children }) {
  return (
    <div className="ryc-field">
      <label className="ryc-label" htmlFor={id}>{label}</label>
      {children}
      {error && <div id={`${id}-error`} className="ryc-field__error">{error}</div>}
    </div>
  );
}

function PasswordInput({ id, visible, onToggle, disabled, ...inputProps }) {
  return (
    <div className="auth-password">
      <input
        id={id}
        type={visible ? 'text' : 'password'}
        className="ryc-input"
        disabled={disabled}
        required
        {...inputProps}
      />
      <button
        type="button"
        className="auth-password__toggle"
        onClick={onToggle}
        disabled={disabled}
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        aria-controls={id}
      >
        <i className={`bi ${visible ? 'bi-eye-slash' : 'bi-eye'}`} aria-hidden="true" />
      </button>
    </div>
  );
}

export default function Register({ onAuthenticated }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    const next = { ...form, [name]: value };
    setForm(next);
    if (error) setError(null);
    setFieldErrors((prev) => {
      const updated = { ...prev, [name]: validateField(name, value, next) };
      if (name === 'password' && next.confirmPassword) {
        updated.confirmPassword = validateField('confirmPassword', next.confirmPassword, next);
      }
      return updated;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    const errors = validateAll(form);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      const { username, email, password } = form;
      const data = await apiFetch('/auth/register', {
        method: 'POST',
        body: { username, email, password },
        auth: false,
      });
      onAuthenticated(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Registration failed. Check your connection and try again.');
      setSubmitting(false);
    }
  };

  const inputProps = (name) => ({
    id: `register-${name}`,
    name,
    value: form[name],
    onChange: handleChange,
    disabled: submitting,
    'aria-invalid': Boolean(fieldErrors[name]),
    'aria-describedby': fieldErrors[name] ? `register-${name}-error` : undefined,
  });

  return (
    <>
      <form onSubmit={handleSubmit} noValidate>
        {error && <div className="auth-error" role="alert">{error}</div>}

        <Field id="register-username" label="Username" error={fieldErrors.username}>
          <input type="text" autoComplete="username" className="ryc-input" required {...inputProps('username')} />
        </Field>

        <Field id="register-email" label="Email" error={fieldErrors.email}>
          <input type="email" autoComplete="email" className="ryc-input" required {...inputProps('email')} />
        </Field>

        <Field id="register-password" label="Password" error={fieldErrors.password}>
          <PasswordInput
            {...inputProps('password')}
            autoComplete="new-password"
            visible={showPassword}
            onToggle={() => setShowPassword((v) => !v)}
          />
        </Field>

        <Field id="register-confirmPassword" label="Confirm password" error={fieldErrors.confirmPassword}>
          <PasswordInput
            {...inputProps('confirmPassword')}
            autoComplete="new-password"
            visible={showConfirm}
            onToggle={() => setShowConfirm((v) => !v)}
          />
        </Field>

        <button type="submit" className="ryc-btn ryc-btn--primary auth-submit" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Create account'}
        </button>
      </form>
      <GoogleSignIn onAuthenticated={onAuthenticated} onError={setError} />
    </>
  );
}
