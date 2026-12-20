import { useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { AlertCircle, Building2, Eye, Loader2, Lock, Mail, X } from 'lucide-react';
import { auth, googleProvider } from '../utils/firebase';
import { BrandLogo } from './BrandLogo';

export interface AuthSuccessInfo {
  isNewSignUp?: boolean;
  businessName?: string;
}

interface AuthModalProps {
  isOpen: boolean;
  variant?: 'modal' | 'gate';
  initialTab?: 'signup' | 'login';
  contextMessage?: string | null;
  onClose: () => void;
  onContinueAsGuest?: () => void;
  onSuccess: (info?: AuthSuccessInfo) => void;
}

function mapFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const msg = err instanceof Error ? err.message : String(err || '');

  switch (code) {
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Email or password is incorrect. Please try again.';
    case 'auth/email-already-in-use':
      return 'An account already exists for this email. Switch to Sign In instead.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/popup-closed-by-user':
      return 'Google Sign-In was canceled before completing.';
    case 'auth/popup-blocked':
      return 'Popup was blocked by your browser. Please allow popups and try again.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled yet in Firebase Console. Use Google Sign-In below, or enable Email/Password under Firebase Auth → Sign-in method.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a minute and try again.';
    default:
      return msg || 'Unable to sign in right now. Please try again.';
  }
}

export function AuthModal({
  isOpen,
  variant = 'modal',
  initialTab = 'signup',
  contextMessage,
  onClose,
  onContinueAsGuest,
  onSuccess,
}: AuthModalProps) {
  const [tab, setTab] = useState<'signup' | 'login'>(initialTab);
  const [businessName, setBusinessName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      setError(null);
      setPassword('');
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const isGate = variant === 'gate';

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = String(email || '').trim();
    const cleanBusinessName = String(businessName || '').trim();

    if (tab === 'signup' && !cleanBusinessName) {
      setError('Please enter your name or business name.');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      if (tab === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        if (cleanBusinessName) {
          try {
            await updateProfile(cred.user, { displayName: cleanBusinessName });
          } catch {
            // Non-blocking profile display name update
          }
        }
        setPassword('');
        onSuccess({ isNewSignUp: true, businessName: cleanBusinessName });
      } else {
        await signInWithEmailAndPassword(auth, cleanEmail, password);
        setPassword('');
        onSuccess({ isNewSignUp: false });
      }
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      onSuccess({ isNewSignUp: false });
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  const cardContent = (
    <div
      className={`w-full max-w-md rounded-2xl border overflow-hidden shadow-2xl ${
        isGate
          ? 'bg-[#071329]/90 backdrop-blur-xl border-emerald-500/30 shadow-[0_24px_80px_rgba(0,0,0,0.65),0_0_40px_rgba(16,185,129,0.12)] text-slate-50'
          : 'glass-card max-h-[90vh] overflow-y-auto'
      }`}
    >
      {/* Header */}
      {isGate ? (
        <div className="px-6 pt-7 pb-4 text-center space-y-3 border-b border-emerald-500/15">
          <div className="relative inline-flex items-center justify-center">
            <span
              aria-hidden="true"
              className="absolute inset-0 rounded-2xl bg-emerald-400/25 blur-xl scale-125 pointer-events-none"
            />
            <BrandLogo
              sizeClass="w-16 h-16"
              className="relative rounded-2xl border-emerald-400/50 shadow-[0_0_28px_rgba(52,211,153,0.45)]"
            />
          </div>
          <div>
            <h1
              id="auth-modal-title"
              className="font-display text-2xl font-bold tracking-tight text-white"
            >
              BizPilot AI
            </h1>
            <p className="text-xs text-slate-300/90 mt-1">
              {tab === 'signup'
                ? 'Create your account to launch your AI command center'
                : 'Sign in to access your synced business workspace'}
            </p>
          </div>
        </div>
      ) : (
        <div className="px-5 py-4 border-b border-slate-200 dark:border-emerald-500/20 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo sizeClass="w-10 h-10" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                BizPilot Account
              </p>
              <h2
                id="auth-modal-title"
                className="text-lg font-bold text-slate-900 dark:text-slate-50"
              >
                {tab === 'signup' ? 'Create Your Free Account' : 'Sign In to BizPilot AI'}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center -mr-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded-lg cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      )}

      {/* Body */}
      <div className="p-5 sm:p-6 space-y-4">
        {contextMessage && (
          <div
            className={`rounded-xl px-3.5 py-2.5 text-xs font-medium leading-relaxed border ${
              isGate
                ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-100'
                : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-900 dark:text-emerald-200'
            }`}
          >
            {contextMessage}
          </div>
        )}

        {/* Create Account / Sign In Tab Switcher */}
        <div
          className={`grid grid-cols-2 gap-1 p-1 rounded-lg border ${
            isGate
              ? 'bg-[#040b18]/85 border-slate-700/80'
              : 'bg-slate-100 dark:bg-[#040b18]/80 border-slate-200 dark:border-slate-800'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              setTab('signup');
              setError(null);
            }}
            className={`min-h-[38px] text-xs font-semibold rounded-md transition-all cursor-pointer ${
              tab === 'signup'
                ? 'bg-emerald-400 text-slate-950 shadow-xs'
                : isGate
                  ? 'text-slate-300 hover:text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            Create Account
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('login');
              setError(null);
            }}
            className={`min-h-[38px] text-xs font-semibold rounded-md transition-all cursor-pointer ${
              tab === 'login'
                ? 'bg-emerald-400 text-slate-950 shadow-xs'
                : isGate
                  ? 'text-slate-300 hover:text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            Sign In
          </button>
        </div>

        {/* Google Sign-In */}
        <button
          type="button"
          disabled={loading || googleLoading}
          onClick={handleGoogleSignIn}
          className={`w-full min-h-[44px] inline-flex items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-semibold rounded-xl border transition-all cursor-pointer disabled:opacity-60 ${
            isGate
              ? 'bg-white/95 hover:bg-white text-slate-900 border-white/20'
              : 'text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border-slate-300 dark:border-slate-700'
          }`}
        >
          {googleLoading ? (
            <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
          ) : (
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
              />
              <path
                fill="#34A853"
                d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09z"
              />
              <path
                fill="#EA4335"
                d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>
          )}
          <span>Continue with Google</span>
        </button>

        <div className="relative flex items-center justify-center">
          <span
            className={`border-t w-full ${
              isGate ? 'border-slate-700/80' : 'border-slate-200 dark:border-slate-800'
            }`}
          />
          <span
            className={`px-3 text-[11px] font-medium whitespace-nowrap ${
              isGate
                ? 'text-slate-400 bg-[#071329]'
                : 'text-slate-400 bg-white dark:bg-[#0b172c]'
            }`}
          >
            or with email
          </span>
          <span
            className={`border-t w-full ${
              isGate ? 'border-slate-700/80' : 'border-slate-200 dark:border-slate-800'
            }`}
          />
        </div>

        {/* Form */}
        <form onSubmit={handleEmailSubmit} className="space-y-3.5">
          {tab === 'signup' && (
            <div>
              <label
                htmlFor={isGate ? 'gate-business-name' : 'auth-business-name'}
                className={`block text-xs font-semibold mb-1 ${
                  isGate ? 'text-slate-200' : 'text-slate-800 dark:text-slate-200'
                }`}
              >
                Name / Business Name
              </label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id={isGate ? 'gate-business-name' : 'auth-business-name'}
                  type="text"
                  required
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="e.g., Summit Coffee Roasters"
                  className={`w-full min-h-[44px] pl-9 pr-3.5 py-2 text-sm rounded-lg border placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-400 ${
                    isGate
                      ? 'text-white bg-[#040b18]/85 border-slate-700/90'
                      : 'text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/85 border-slate-300 dark:border-slate-700/80'
                  }`}
                />
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor={isGate ? 'gate-email' : 'auth-email'}
              className={`block text-xs font-semibold mb-1 ${
                isGate ? 'text-slate-200' : 'text-slate-800 dark:text-slate-200'
              }`}
            >
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id={isGate ? 'gate-email' : 'auth-email'}
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@yourbusiness.com"
                className={`w-full min-h-[44px] pl-9 pr-3.5 py-2 text-sm rounded-lg border placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-400 ${
                  isGate
                    ? 'text-white bg-[#040b18]/85 border-slate-700/90'
                    : 'text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/85 border-slate-300 dark:border-slate-700/80'
                }`}
              />
            </div>
          </div>

          <div>
            <label
              htmlFor={isGate ? 'gate-password' : 'auth-password'}
              className={`block text-xs font-semibold mb-1 ${
                isGate ? 'text-slate-200' : 'text-slate-800 dark:text-slate-200'
              }`}
            >
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id={isGate ? 'gate-password' : 'auth-password'}
                type="password"
                required
                minLength={6}
                autoComplete={tab === 'signup' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  tab === 'signup'
                    ? 'Create a password (min. 6 characters)'
                    : 'Enter your password'
                }
                className={`w-full min-h-[44px] pl-9 pr-3.5 py-2 text-sm rounded-lg border placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-400 ${
                  isGate
                    ? 'text-white bg-[#040b18]/85 border-slate-700/90'
                    : 'text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/85 border-slate-300 dark:border-slate-700/80'
                }`}
              />
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg bg-red-950/70 border border-red-500/45 px-3 py-2.5 text-xs text-red-100"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-300" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading || googleLoading}
            className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-xl transition-all cursor-pointer disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{tab === 'signup' ? 'Creating Account...' : 'Signing In...'}</span>
              </>
            ) : (
              <span>{tab === 'signup' ? 'Create Free Account' : 'Sign In'}</span>
            )}
          </button>
        </form>

        {isGate && onContinueAsGuest && (
          <div className="pt-2 border-t border-slate-800/80 text-center">
            <button
              type="button"
              onClick={onContinueAsGuest}
              className="inline-flex items-center justify-center gap-1.5 text-xs font-medium text-slate-300/90 hover:text-emerald-300 underline underline-offset-4 transition-colors cursor-pointer py-1"
            >
              <Eye className="w-3.5 h-3.5 opacity-80" />
              <span>Continue as Guest (Demo Preview)</span>
            </button>
          </div>
        )}

        {!isGate && (
          <p className="text-[11px] text-center text-slate-500 dark:text-slate-400 leading-relaxed">
            Your business profiles, Saved Vault, drafts, theme &amp; BizPilot Plus membership stay synced across all your devices.
          </p>
        )}
      </div>
    </div>
  );

  if (isGate) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        className="fixed inset-0 z-[80] min-h-screen flex items-center justify-center p-4 overflow-y-auto bg-[#040b18]/92"
      >
        {/* Blurred dark-blue atmospheric backdrop */}
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none overflow-hidden"
        >
          <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[680px] h-[420px] rounded-full bg-emerald-500/15 blur-[130px]" />
          <div className="absolute bottom-[-120px] left-[12%] w-[520px] h-[380px] rounded-full bg-blue-600/20 blur-[140px]" />
          <div className="absolute top-[30%] right-[-80px] w-[420px] h-[420px] rounded-full bg-cyan-500/12 blur-[130px]" />
          <div className="absolute inset-0 backdrop-blur-md bg-[#040b18]/50" />
        </div>

        <div className="relative z-10 w-full flex flex-col items-center py-6 animate-enter">
          {cardContent}
          <p className="mt-4 text-[11px] text-slate-400/90 text-center">
            Free plan includes 5 monthly AI credits · Upgrade to BizPilot Plus ($10/mo) anytime
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-[70] flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/70 backdrop-blur-sm animate-enter"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {cardContent}
    </div>
  );
}
