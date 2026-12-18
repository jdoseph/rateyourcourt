export const API_BASE_URL = process.env.REACT_APP_API_URL || '/api';

const TOKEN_KEY = 'token';

export class ApiError extends Error {
  // field: which form field the server blamed, when it says (e.g. 'username').
  constructor(message, status, field) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.field = field;
  }
}

function tokenExpired(token) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now();
  } catch {
    return false; // not a decodable JWT: let the server decide
  }
}

function notifyExpired() {
  // Deferred so listeners never set state while another component renders.
  setTimeout(() => window.dispatchEvent(new Event('auth:expired')), 0);
}

export function getToken() {
  let token;
  try {
    token = localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
  if (token && tokenExpired(token)) {
    clearToken();
    notifyExpired();
    return null;
  }
  return token;
}

export function setToken(token) {
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // storage blocked (private mode): the session lasts until reload
  }
}

export function clearToken() {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    // storage blocked: nothing stored
  }
}

const API_ORIGIN = /^https?:\/\//i.test(API_BASE_URL) ? new URL(API_BASE_URL).origin : '';

export function resolveMediaUrl(path) {
  if (!path) return '';
  if (/^(https?:|data:|blob:)/i.test(path) || path.startsWith('//')) return path;
  return `${API_ORIGIN}${path.startsWith('/') ? '' : '/'}${path}`;
}

function isPlainBody(body) {
  return body !== undefined && body !== null
    && !(body instanceof FormData) && !(body instanceof Blob)
    && !(body instanceof URLSearchParams) && typeof body !== 'string';
}

export async function apiFetch(path, { method = 'GET', body, auth = true, signal, headers } = {}) {
  const finalHeaders = { ...headers };
  let payload = body;
  if (isPlainBody(body)) {
    finalHeaders['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const token = auth ? getToken() : null;
  if (token) finalHeaders.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE_URL}${path}`, { method, headers: finalHeaders, body: payload, signal });

  if (res.status === 204) return null;
  const isJson = (res.headers.get('content-type') || '').includes('application/json');
  const data = isJson ? await res.json().catch(() => null) : null;

  if (!res.ok) {
    if (res.status === 401 && token) {
      clearToken();
      notifyExpired();
    }
    throw new ApiError(data?.error || `Request failed (${res.status})`, res.status, data?.field);
  }
  return data;
}

// Legacy helpers return the server's { error } instead of throwing, as callers expect.
function legacy(path, options) {
  return apiFetch(path, options).catch((err) => {
    if (err instanceof ApiError) return { error: err.message, status: err.status };
    throw err;
  });
}

export function saveToken(token) {
  setToken(token);
  window.dispatchEvent(new Event('login'));
}

export function logout() {
  clearToken();
  window.dispatchEvent(new Event('logout'));
}

export const register = ({ username, email, password }) =>
  legacy('/auth/register', { method: 'POST', body: { username, email, password }, auth: false });

export const login = ({ email, password }) =>
  legacy('/auth/login', { method: 'POST', body: { email, password }, auth: false });

export const getUserProfile = () => legacy('/users/profile');

export const updateAvatarColors = (colors) => legacy('/users/avatar-colors', { method: 'PUT', body: colors });

export const updatePassword = ({ currentPassword, newPassword }) =>
  legacy('/users/password', { method: 'PUT', body: { currentPassword, newPassword } });

export const updateNotificationSettings = (settings) =>
  legacy('/users/notification-settings', { method: 'PUT', body: settings });

export const updatePrivacySettings = (settings) =>
  legacy('/users/privacy-settings', { method: 'PUT', body: settings });

export const deleteAccount = () => legacy('/users/account', { method: 'DELETE' });

export const getUserReviews = () => legacy('/users/reviews');

export const updateReview = (reviewId, { rating, comment }) =>
  legacy(`/users/reviews/${reviewId}`, { method: 'PUT', body: { rating, comment } });

export const deleteReview = (reviewId) => legacy(`/users/reviews/${reviewId}`, { method: 'DELETE' });

export const getUserSavedCourts = () => legacy('/users/saved-courts');

export const saveCourtForUser = (courtId) => legacy(`/users/saved-courts/${courtId}`, { method: 'POST' });

export const removeSavedCourt = (courtId) => legacy(`/users/saved-courts/${courtId}`, { method: 'DELETE' });

export const isCourtSavedByUser = (courtId) => legacy(`/users/saved-courts/${courtId}/status`);
