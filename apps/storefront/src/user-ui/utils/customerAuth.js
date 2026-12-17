import {
  browserSupportsWebAuthn,
  platformAuthenticatorIsAvailable,
  startAuthentication,
  startRegistration,
} from '@simplewebauthn/browser';

// The long-lived session is an httpOnly cookie that scripts cannot read. Only the 15-minute access token is kept here.
const TOKEN_KEY = 'elite_customer_token';
const KNOWN_DEVICE_KEY = 'elite_fingerprint_device';

export class LoginRequiredError extends Error {
  constructor() {
    super('Please sign in with your fingerprint to place your order.');
    this.name = 'LoginRequiredError';
  }
}

async function post(path, body = {}) {
  let response;
  try {
    response = await fetch(`/api/v1/auth${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('Could not reach the server. Please check your connection and try again.');
  }
  const json = await response.json().catch(() => null);
  if (!response.ok || !json?.success) {
    throw new Error(json?.errors?.[0]?.message || json?.message || 'Could not sign you in. Please try again.');
  }
  return json.data;
}

function keepSession(session) {
  if (session) sessionStorage.setItem(TOKEN_KEY, session.accessToken);
  else sessionStorage.removeItem(TOKEN_KEY);
  return session;
}

const rememberDevice = () => localStorage.setItem(KNOWN_DEVICE_KEY, '1');

/** True when somebody has used fingerprint login in this browser before. */
export const isKnownDevice = () => localStorage.getItem(KNOWN_DEVICE_KEY) === '1';

let restoring = null;
/** The signed-in customer with a fresh token, or null. Throws when the server cannot be reached. */
export function restoreSession() {
  restoring ??= post('/session')
    .then(keepSession)
    .finally(() => {
      restoring = null;
    });
  return restoring;
}

function tokenIsFresh(token) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return payload.exp * 1000 > Date.now() + 30000;
  } catch {
    return false;
  }
}

/** fetch() for pages that need a signed-in customer. Throws LoginRequiredError when the session is over. */
export async function customerFetch(path, init = {}) {
  const send = (token) =>
    fetch(`/api/v1${path}`, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token}` } });
  const renew = async () => {
    const session = await restoreSession();
    if (!session) throw new LoginRequiredError();
    return session.accessToken;
  };

  const saved = sessionStorage.getItem(TOKEN_KEY) || '';
  const response = await send(tokenIsFresh(saved) ? saved : await renew());
  return response.status === 401 ? send(await renew()) : response;
}

async function askFingerprint(prompt, isLogin) {
  try {
    return await prompt();
  } catch (err) {
    console.warn('[fingerprint]', err?.name, err?.message);
    if (err?.name === 'NotAllowedError' || err?.name === 'AbortError') {
      throw new Error(
        isLogin
          ? 'Fingerprint was cancelled or not found on this device. If you are new here, create an account first.'
          : 'Fingerprint was cancelled. Please try again.'
      );
    }
    if (err?.name === 'InvalidStateError') throw new Error('This device already has an account. Please sign in instead.');
    if (err?.name === 'SecurityError') {
      throw new Error('Fingerprint login does not work on this web address. Please open the website on its main address.');
    }
    throw new Error(
      `Fingerprint did not work on this device. Please check that a screen lock is set up, then try again. (${err?.name || 'Error'})`
    );
  }
}

function requireSupport() {
  if (!browserSupportsWebAuthn()) {
    throw new Error('This browser does not support fingerprint login. Please open the website in Chrome or Safari.');
  }
}

export async function signUpWithFingerprint({ name, phone }) {
  requireSupport();
  const thisDevice = await platformAuthenticatorIsAvailable();
  const optionsJSON = await post('/passkey/signup/options', {
    name,
    phone,
    thisDevice,
    website: window.location.origin,
  });
  const response = await askFingerprint(() => startRegistration({ optionsJSON }), false);
  const session = keepSession(await post('/passkey/signup/verify', { response }));
  rememberDevice();
  return session;
}

export async function signInWithFingerprint() {
  requireSupport();
  const optionsJSON = await post('/passkey/login/options', { website: window.location.origin });
  const response = await askFingerprint(() => startAuthentication({ optionsJSON }), true);
  const session = keepSession(await post('/passkey/login/verify', { response }));
  rememberDevice();
  return session;
}

export async function endSession() {
  await post('/session/end');
  keepSession(null);
}
