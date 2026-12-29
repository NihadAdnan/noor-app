import { Browser } from '@capacitor/browser';
import { Capacitor } from '@capacitor/core';
import { useSyncExternalStore } from 'react';
import { t, tr, type TKey } from './i18n';
import { STORE_URL } from './shopApi';

/**
 * The Noor account. Only the tracker needs it; the rest of the app works without logging in.
 * The server is part of the store (store/src/lib/app-auth.ts).
 */

const ACCOUNT_KEY = 'noor_account_v1';
const LOGIN_KEY = 'noor_login_v1';
const OPTIONS_KEY = 'noor_login_options_v1';

export interface Account {
  token: string;
  user: { id: number; name: string; email: string | null };
}
export type BrowserProvider = 'google' | 'apple' | 'facebook' | 'passkey';
export type CodeChannel = 'email' | 'phone';
export type LoginOptions = Record<BrowserProvider | CodeChannel, boolean>;

/** An answer from the server. status 0 = no connection */
export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') as T | null;
  } catch {
    return null;
  }
}
function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch { /* ignore */ }
}

const saved = read<Account>(ACCOUNT_KEY);
let account = saved?.user ? saved : null;
let expired = false;
/** True after the server ended the login, so the login page can say why it is there */
export const loginExpired = () => expired;
const listeners = new Set<() => void>();
function setAccount(next: Account | null) {
  account = next;
  if (next) expired = false;
  write(ACCOUNT_KEY, next);
  listeners.forEach(tell => tell());
}

export function useAccount(): Account | null {
  return useSyncExternalStore(
    tell => {
      listeners.add(tell);
      return () => listeners.delete(tell);
    },
    () => account
  );
}

export async function api<T>(method: string, path: string, body?: unknown): Promise<T> {
  const token = account?.token;
  let res: Response;
  try {
    res = await fetch(`${STORE_URL}/api/app/${path}`, {
      method,
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      // A free server that was asleep can take a while to wake up
      signal: AbortSignal.timeout(60_000)
    });
  } catch {
    throw new ApiError(t('No connection. Please check your internet and try again.'), 0);
  }
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (res.ok) return data;
  // Logged out on the server, for example because the account was deleted on another phone
  if (res.status === 401 && token && account?.token === token) {
    expired = true;
    setAccount(null);
  }
  throw new ApiError(tr(data.error ?? 'Something went wrong. Please try again.'), res.status);
}

/* ------------------------------------------------------------- log in */

export const savedLoginOptions = () => read<LoginOptions>(OPTIONS_KEY);
export async function loadLoginOptions(): Promise<LoginOptions> {
  const options = await api<LoginOptions>('GET', 'auth/options');
  write(OPTIONS_KEY, options);
  return options;
}

/** Returns the code itself on a test server, which sends no real messages. */
export const sendLoginCode = (channel: CodeChannel, to: string) =>
  api<{ to: string; devCode?: string }>('POST', 'auth/code', { channel, to });

export async function logInWithCode(channel: CodeChannel, to: string, code: string) {
  setAccount(await api<Account>('POST', 'auth/verify', { channel, to, code }));
}

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const isAndroid = () => Capacitor.isNativePlatform();
const APP_RETURN = 'com.noor.companion://auth';

/** Opens the phone's browser. The login comes back through finishBrowserLogin. */
export async function startBrowserLogin(provider: BrowserProvider) {
  // The secret stays in the app, so nobody else can use the code that comes back
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  write(LOGIN_KEY, verifier);
  const params = new URLSearchParams({
    challenge: base64url(new Uint8Array(hash)),
    return: isAndroid() ? APP_RETURN : location.origin + location.pathname
  });
  const url = `${STORE_URL}/${provider === 'passkey' ? 'app-login' : `api/app/auth/oauth/${provider}`}?${params}`;
  if (isAndroid()) await Browser.open({ url, toolbarColor: '#262F6B' });
  else location.assign(url);
}

const LOGIN_PROBLEMS: Record<string, TKey> = {
  cancelled: 'Login was cancelled.',
  unavailable: 'This way to log in is not available yet.',
  busy: 'Too many tries. Please wait a few minutes.'
};

export const isLoginReturn = (url: string) =>
  url.startsWith(`${APP_RETURN}?`) || (!isAndroid() && /[?&]auth(_error)?=/.test(url));

/** Completes a login that came back from the browser. */
export async function finishBrowserLogin(url: string) {
  const params = new URL(url).searchParams;
  const verifier = read<string>(LOGIN_KEY);
  write(LOGIN_KEY, null);
  const problem = params.get('auth_error');
  if (problem) throw new ApiError(t(LOGIN_PROBLEMS[problem] ?? 'Login did not work. Please try again.'), 400);
  if (!verifier) throw new ApiError(t('This login has expired. Please try again.'), 400);
  setAccount(await api<Account>('POST', 'auth/exchange', { code: params.get('auth'), verifier }));
}

/* ------------------------------------------------------------ account */

export async function renameAccount(name: string) {
  const { user } = await api<{ user: Account['user'] }>('PATCH', 'me', { name });
  if (account) setAccount({ ...account, user });
}

export async function logOut() {
  // The phone forgets the account even without a connection
  await api('DELETE', 'me').catch(() => undefined);
  setAccount(null);
}

export async function deleteAccount() {
  await api('DELETE', 'me?account=1');
  setAccount(null);
}
