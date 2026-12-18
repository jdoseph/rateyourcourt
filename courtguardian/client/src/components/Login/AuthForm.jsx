import React, { useEffect, useState } from 'react';
import { ApiError, apiFetch } from '../../api';
import GoogleSignIn from './GoogleSignIn';
import { PASSWORD_RULES, validate } from './authRules';

const EMPTY = { username: '', email: '', password: '' };

// One form for both modes. Errors appear after a field is left or on submit, never while typing.
export default function AuthForm({ mode, onAuthenticated }) {
  const isRegister = mode === 'register';
  const [form, setForm] = useState(EMPTY);
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  // Focus after render: inputs are disabled while submitting, so focusing synchronously does nothing.
  const [focusTarget, setFocusTarget] = useState(null);

  const clientErrors = validate(mode, form);
  const errorFor = (name) => serverErrors[name] || ((touched[name] || submitted) ? clientErrors[name] : null);
  const fieldId = (name) => `${mode}-${name}`;
  useEffect(() => {
    if (!focusTarget) return;
    document.getElementById(`${mode}-${focusTarget}`)?.focus();
    setFocusTarget(null);
  }, [focusTarget, mode]);

  const onChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    setServerErrors((s) => ({ ...s, [name]: null }));
    setFormError(null);
  };
  const onBlur = (e) => setTouched((t) => ({ ...t, [e.target.name]: true }));

  const onSubmit = async (e) => {
    e.preventDefault();
    setSubmitted(true);
    const firstInvalid = Object.keys(clientErrors)[0];
    if (firstInvalid) return setFocusTarget(firstInvalid);

    setSubmitting(true);
    try {
      const body = isRegister ? { ...form, email: form.email.trim() } : { email: form.email.trim(), password: form.password };
      onAuthenticated(await apiFetch(isRegister ? '/auth/register' : '/auth/login', { method: 'POST', body, auth: false }));
    } catch (err) {
      setSubmitting(false);
      if (err instanceof ApiError && err.field && err.field in EMPTY) {
        setServerErrors({ [err.field]: err.message });
        setFocusTarget(err.field);
      } else {
        setFormError(err instanceof ApiError ? err.message : "Can't reach the server. Check your connection and try again.");
      }
    }
  };

  const describedBy = (name, extra) => [errorFor(name) && `${fieldId(name)}-error`, extra].filter(Boolean).join(' ') || undefined;
  const input = (name) => ({
    id: fieldId(name),
    name,
    value: form[name],
    onChange,
    onBlur,
    disabled: submitting,
    className: 'ryc-input',
    'aria-invalid': Boolean(errorFor(name)),
  });
  // Server errors arrive after a wait, so they are announced; client ones sit beside the focused field.
  const error = (name) => errorFor(name) && (
    <p id={`${fieldId(name)}-error`} className="auth-field__error" role={serverErrors[name] ? 'alert' : undefined}>
      {errorFor(name)}
    </p>
  );

  return (
    <div className="auth-form">
      <GoogleSignIn mode={mode} onAuthenticated={onAuthenticated} onError={setFormError} />

      <form onSubmit={onSubmit} noValidate>
        {formError && <p className="auth-error" role="alert">{formError}</p>}

        {isRegister && (
          <div className="auth-field">
            <label className="ryc-label" htmlFor={fieldId('username')}>Username</label>
            <input
              {...input('username')}
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck="false"
              maxLength={50}
              aria-describedby={describedBy('username', !errorFor('username') && `${fieldId('username')}-hint`)}
            />
            {error('username') || <p id={`${fieldId('username')}-hint`} className="auth-field__hint">Shown on your reviews. Letters, numbers, - and _.</p>}
          </div>
        )}

        <div className="auth-field">
          <label className="ryc-label" htmlFor={fieldId('email')}>Email</label>
          <input {...input('email')} type="email" autoComplete="email" inputMode="email" autoCapitalize="none" spellCheck="false" aria-describedby={describedBy('email')} />
          {error('email')}
        </div>

        <div className="auth-field">
          <label className="ryc-label" htmlFor={fieldId('password')}>Password</label>
          <div className="auth-password">
            <input
              {...input('password')}
              type={showPassword ? 'text' : 'password'}
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              aria-describedby={describedBy('password', isRegister && `${fieldId('password')}-rules`)}
            />
            <button
              type="button"
              className="auth-password__toggle"
              onClick={() => setShowPassword((v) => !v)}
              aria-pressed={showPassword}
              aria-controls={fieldId('password')}
              disabled={submitting}
            >
              {showPassword ? 'Hide' : 'Show'}<span className="visually-hidden"> password</span>
            </button>
          </div>
          {error('password')}
          {isRegister && (
            <ul id={`${fieldId('password')}-rules`} className="auth-rules">
              {PASSWORD_RULES.map((rule) => {
                const met = rule.test(form.password);
                return (
                  <li key={rule.id} data-met={met}>
                    <span aria-hidden="true">{met ? '✓' : '·'}</span> {rule.label}
                    <span className="visually-hidden">{met ? ' (done)' : ' (not yet)'}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <button type="submit" className="ryc-btn auth-submit" disabled={submitting}>
          {submitting ? (isRegister ? 'Creating account…' : 'Logging in…') : (isRegister ? 'Create account' : 'Log in')}
        </button>
      </form>
    </div>
  );
}
