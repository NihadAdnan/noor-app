import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, HandHeart, ListChecks, Loader2, RotateCw } from 'lucide-react';
import {
  loadLoginOptions, logInWithCode, loginExpired, savedLoginOptions, sendLoginCode, startBrowserLogin,
  type BrowserProvider, type CodeChannel, type LoginOptions
} from '../lib/account';
import { feedback } from '../lib/feedback';

// Local builds and test APKs also show the ways to log in that still need their keys (store/README.md)
const SHOW_MISSING = import.meta.env.DEV || import.meta.env.VITE_TEST_TOOLS === '1';

const PROVIDERS: Array<{ id: BrowserProvider; name: string; logo: ReactNode }> = [
  {
    id: 'google',
    name: 'Google',
    logo: (
      <svg viewBox="0 0 48 48" width="19" height="19" aria-hidden="true">
        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
      </svg>
    )
  }
];

const STARS = [
  [8, 22, 2], [17, 64, 1.5], [26, 14, 1.5], [35, 40, 2], [44, 74, 1.5], [52, 18, 2], [61, 52, 1.5], [90, 70, 2], [94, 20, 1.5], [72, 80, 1.5]
];

interface LoginPanelProps {
  /** A login that is coming back from the browser right now */
  finishing: boolean;
}

/** The login page of the tracker. */
export function LoginPanel({ finishing }: LoginPanelProps) {
  const [options, setOptions] = useState<LoginOptions | null>(savedLoginOptions);
  const [loading, setLoading] = useState(true);
  const [slow, setSlow] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState(() => (loginExpired() ? 'You were logged out. Please log in again.' : ''));
  const [contact, setContact] = useState('');
  const [busy, setBusy] = useState<BrowserProvider | 'code' | null>(null);
  const [sent, setSent] = useState<{ channel: CodeChannel; to: string; devCode?: string } | null>(null);

  useEffect(() => {
    let active = true;
    const slowTimer = window.setTimeout(() => active && setSlow(true), 3000);
    loadLoginOptions()
      .then(o => {
        if (active) setOptions(o);
      })
      .catch(() => undefined)
      .finally(() => {
        window.clearTimeout(slowTimer);
        if (!active) return;
        setLoading(false);
        setSlow(false);
      });
    return () => {
      active = false;
      window.clearTimeout(slowTimer);
    };
  }, [attempt]);

  // Coming back from the browser without logging in
  useEffect(() => {
    const back = () => {
      if (document.visibilityState === 'visible') setBusy(b => (b === 'code' ? b : null));
    };
    document.addEventListener('visibilitychange', back);
    window.addEventListener('pageshow', back);
    return () => {
      document.removeEventListener('visibilitychange', back);
      window.removeEventListener('pageshow', back);
    };
  }, []);

  const problem = (err: unknown) => setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');

  const openBrowser = async (provider: BrowserProvider) => {
    setError('');
    setBusy(provider);
    try {
      await startBrowserLogin(provider);
    } catch (err) {
      setBusy(null);
      problem(err);
    }
  };

  const sendCode = async (channel: CodeChannel, to: string) => {
    setError('');
    setBusy('code');
    try {
      const answer = await sendLoginCode(channel, to);
      setSent({ channel, to: answer.to, devCode: answer.devCode });
    } catch (err) {
      problem(err);
    }
    setBusy(null);
  };

  const canCode = !!options && (options.email || options.phone);
  const submitContact = (e: FormEvent) => {
    e.preventDefault();
    const channel: CodeChannel = contact.includes('@') || !options?.phone ? 'email' : 'phone';
    if (channel === 'email' && !options?.email) setError('Please enter your mobile number.');
    else void sendCode(channel, contact.trim());
  };

  const shown = options ? PROVIDERS.filter(p => options[p.id] || SHOW_MISSING) : [];
  const missing = !!options && shown.some(p => !options[p.id]);

  return (
    <div className="login">
      <section className="hero-card login-hero">
        <div className="login-sky" aria-hidden="true">
          {STARS.map(([x, y, size], i) => (
            <span key={i} style={{ left: `${x}%`, top: `${y}%`, width: size * 2, height: size * 2, animationDelay: `${(i % 5) * 0.7}s` }} />
          ))}
          <svg className="login-moon" viewBox="0 0 60 60"><path d="M40 6a25 25 0 1 0 14 34A20 20 0 0 1 40 6z" /></svg>
        </div>
        <div className="hero-content">
          <h1>Your day with Allah, one tap at a time</h1>
          <p>A private tracker for salah, Quran, dhikr and duas. Each day starts fresh.</p>
          <ul className="login-points">
            <li><ListChecks size={16} /> Five daily prayers</li>
            <li><BookOpen size={16} /> Quran and dhikr goals</li>
            <li><HandHeart size={16} /> Duas you read today</li>
          </ul>
        </div>
      </section>

      <section className="card login-box" aria-busy={finishing || loading}>
        {finishing ? (
          <div className="login-wait" role="status"><Loader2 size={26} className="spin" /> Logging you in…</div>
        ) : sent ? (
          <CodeStep
            key={`${sent.to}-${sent.devCode ?? ''}`}
            sent={sent}
            sending={busy === 'code'}
            sendError={error}
            onBack={() => {
              setSent(null);
              setError('');
            }}
            onResend={() => void sendCode(sent.channel, sent.to)}
          />
        ) : (
          <>
            <div>
              <h2 className="login-title">Log in to start</h2>
              <p className="text-sm muted" style={{ margin: '2px 0 0' }}>New here? Your account is created automatically.</p>
            </div>

            {!options && loading && (
              <div className="login-providers" role="status" aria-label="Loading">
                {[0, 1].map(i => <span key={i} className="login-skeleton" />)}
              </div>
            )}
            {!options && slow && <p className="text-xs muted" style={{ margin: 0 }}>Waking up the server, this can take up to a minute…</p>}
            {!options && !loading && (
              <div className="login-offline">
                <p className="text-sm muted" style={{ margin: 0 }}>We could not reach the server. Please check your internet.</p>
                <button
                  type="button"
                  className="btn btn-soft"
                  onClick={() => {
                    setLoading(true);
                    setAttempt(n => n + 1);
                  }}
                >
                  <RotateCw size={14} /> Try again
                </button>
              </div>
            )}

            {options && (
              <>
                {shown.length > 0 && (
                  <div className="login-providers">
                    {shown.map(p => (
                      <button
                        type="button"
                        key={p.id}
                        className="login-provider"
                        disabled={!options[p.id] || busy !== null}
                        onClick={() => void openBrowser(p.id)}
                      >
                        {busy === p.id ? <Loader2 size={19} className="spin" /> : p.logo}
                        <span>Continue with {p.name}{!options[p.id] && <small>Needs setup</small>}</span>
                      </button>
                    ))}
                  </div>
                )}
                {canCode && (
                  <>
                    {shown.length > 0 && <div className="login-or"><span>or get a code</span></div>}
                    <form className="login-contact" onSubmit={submitContact}>
                      <input
                        className="input-field"
                        type={options.phone && !options.email ? 'tel' : 'text'}
                        inputMode={options.phone && !options.email ? 'tel' : 'email'}
                        autoComplete={options.email ? 'email' : 'tel'}
                        autoCapitalize="none"
                        spellCheck={false}
                        placeholder={options.email && options.phone ? 'Email or mobile number' : options.email ? 'Email address' : 'Mobile number'}
                        aria-label={options.email && options.phone ? 'Email or mobile number' : options.email ? 'Email address' : 'Mobile number'}
                        value={contact}
                        onChange={e => setContact(e.target.value)}
                      />
                      <button className="btn btn-primary" disabled={contact.trim().length < 5 || busy !== null} aria-label="Send me a code">
                        {busy === 'code' ? <Loader2 size={18} className="spin" /> : <ArrowRight size={18} />}
                      </button>
                    </form>
                  </>
                )}
              </>
            )}
            {error && <p className="login-error" role="alert">{error}</p>}
            {SHOW_MISSING && missing && (
              <p className="text-xs muted login-note">Test build: a “Needs setup” button waits for its keys and is hidden in the public app.</p>
            )}
            <p className="text-xs muted login-note">Only the tracker needs an account. Everything else in Noor works without one.</p>
          </>
        )}
      </section>
    </div>
  );
}

const CODE_LENGTH = 6;
const RESEND_SECONDS = 45;

interface CodeStepProps {
  sent: { channel: CodeChannel; to: string; devCode?: string };
  sending: boolean;
  sendError: string;
  onBack: () => void;
  onResend: () => void;
}

function CodeStep({ sent, sending, sendError, onBack, onResend }: CodeStepProps) {
  const [code, setCode] = useState('');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');
  const [wait, setWait] = useState(RESEND_SECONDS);
  const field = useRef<HTMLInputElement>(null);

  const waiting = wait > 0;
  useEffect(() => {
    if (!waiting) return;
    const timer = window.setInterval(() => setWait(s => s - 1), 1000);
    return () => window.clearInterval(timer);
  }, [waiting]);

  const enter = async (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, CODE_LENGTH);
    setCode(digits);
    setError('');
    if (digits.length < CODE_LENGTH || checking) return;
    setChecking(true);
    try {
      // When it works the whole page changes to the tracker
      await logInWithCode(sent.channel, sent.to, digits);
      feedback('goal');
    } catch (err) {
      feedback('error');
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
      setCode('');
      setChecking(false);
      window.setTimeout(() => field.current?.focus());
    }
  };

  return (
    <>
      <div className="row" style={{ gap: 12 }}>
        <button type="button" className="btn btn-outline" style={{ padding: '7px 11px' }} onClick={onBack} aria-label="Use another way to log in">
          <ArrowLeft size={18} />
        </button>
        <div style={{ minWidth: 0 }}>
          <h2 className="login-title">Enter the code</h2>
          <p className="text-sm muted" style={{ margin: 0, overflowWrap: 'anywhere' }}>Sent to {sent.to}</p>
        </div>
      </div>
      <label className={`code-boxes ${error ? 'is-wrong' : ''} ${checking ? 'is-checking' : ''}`}>
        {/* One real field over six boxes, so pasting and the code suggestion of the phone work */}
        <input
          ref={field}
          autoFocus
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          aria-label="6-digit code"
          value={code}
          readOnly={checking}
          onChange={e => void enter(e.target.value)}
        />
        {Array.from({ length: CODE_LENGTH }, (_, i) => (
          <span key={i} className={`${code[i] ? 'is-filled' : ''} ${i === code.length ? 'is-next' : ''}`} aria-hidden="true">{code[i]}</span>
        ))}
      </label>
      {checking && <p className="text-sm muted row" style={{ margin: 0 }} role="status"><Loader2 size={15} className="spin" /> Checking…</p>}
      {(error || sendError) && <p className="login-error" role="alert">{error || sendError}</p>}
      {sent.devCode && (
        <button type="button" className="login-dev" onClick={() => void enter(sent.devCode!)}>
          Test server, no message was sent. Your code is <strong>{sent.devCode}</strong>. Tap to use it.
        </button>
      )}
      <button type="button" className="btn btn-outline" disabled={waiting || sending} onClick={onResend}>
        {waiting ? `Send again in ${wait}s` : sending ? 'Sending…' : 'Send a new code'}
      </button>
    </>
  );
}
