import { useState, FormEvent } from 'react';
import { Eye, EyeOff, LogIn, UserPlus } from 'lucide-react';
import { Modal } from '../Common/Modal';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useTheme } from '../../contexts/ThemeContext';

const GoogleIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
  </svg>
);

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
}

type AuthView = 'login' | 'signup';

export function AuthModal({ open, onClose }: AuthModalProps) {
  const { signIn, signUp, signInWithGoogle } = useAuth();
  const { addToast } = useToast();
  const { theme } = useTheme();
  const [view, setView] = useState<AuthView>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const reset = () => {
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setShowPass(false);
  };

  const switchView = (v: AuthView) => {
    reset();
    setView(v);
  };

  const handleGoogleLogin = async () => {
    setGoogleLoading(true);
    const { error } = await signInWithGoogle();
    setGoogleLoading(false);
    if (error) {
      addToast(error, 'error');
    }
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      addToast('Please fill in all fields.', 'warning');
      return;
    }
    setLoading(true);
    const { error } = await signIn(email, password);
    setLoading(false);
    if (error) {
      addToast(error, 'error');
    } else {
      reset();
      onClose();
    }
  };

  const handleSignup = async (e: FormEvent) => {
    e.preventDefault();
    if (!email || !password || !confirmPassword) {
      addToast('Please fill in all fields.', 'warning');
      return;
    }
    if (password.length < 8) {
      addToast('Password must be at least 8 characters.', 'warning');
      return;
    }
    if (password !== confirmPassword) {
      addToast('Passwords do not match.', 'error');
      return;
    }
    setLoading(true);
    const { error } = await signUp(email, password);
    if (error) {
      setLoading(false);
      addToast(error, 'error');
      return;
    }
    const { error: signInError } = await signIn(email, password);
    setLoading(false);
    if (signInError) {
      addToast('Account created! Please sign in.', 'success');
      switchView('login');
    } else {
      addToast('Account created! You have 5 free prompts.', 'success');
      reset();
      onClose();
    }
  };

  const inputClass =
    'w-full bg-bg-surface border border-border-base rounded-lg px-3.5 py-2.5 text-sm font-mono text-text-primary placeholder-text-muted focus:border-primary focus:outline-none transition-colors neon-input';

  const logoBackground =
    (theme || 'dark') === 'light'
      ? '/PromptStudios_Logo_Horizontal_White_Neon_Border.png'
      : '/PromptStudios℠_Logo_Horizontal_Website_Background_Black.png';

  return (
    <Modal open={open} onClose={onClose} size="sm">
      <div className="flex flex-col items-center gap-5">
        <div className="text-center">
          <div className="inline-flex items-center justify-center mb-4">
            <img
              src={logoBackground}
              alt="PromptStudio℠"
              className="h-8 w-auto object-contain"
            />
          </div>
          <h2 className="font-display font-bold text-xl text-text-primary mb-1">
            {view === 'login' ? 'Sign in to continue' : 'Create your account'}
          </h2>
          <p className="text-xs text-text-muted font-mono">
            {view === 'login'
              ? 'Access your free prompts after signing in'
              : 'Sign up and get 5 free prompt generations'}
          </p>
        </div>

        <div className="w-full">
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={googleLoading || loading}
            className="w-full flex items-center justify-center gap-2.5 bg-white hover:bg-gray-50 disabled:opacity-50 text-gray-800 font-semibold text-sm rounded-lg px-4 py-2.5 transition-all duration-200 border border-gray-200 shadow-sm"
          >
            {googleLoading ? (
              <span className="w-4 h-4 border-2 border-gray-300 border-t-gray-700 rounded-full animate-spin" />
            ) : (
              <GoogleIcon />
            )}
            {googleLoading ? 'Redirecting…' : 'Continue with Google'}
          </button>
        </div>

        <div className="w-full flex items-center gap-3">
          <div className="flex-1 h-px bg-border-base" />
          <span className="text-xs text-text-muted font-mono">or</span>
          <div className="flex-1 h-px bg-border-base" />
        </div>

        {view === 'login' ? (
          <form onSubmit={handleLogin} className="w-full space-y-3.5" noValidate>
            <div>
              <label htmlFor="modal-email" className="block text-xs text-text-secondary mb-1.5 font-mono uppercase tracking-wider">
                Email
              </label>
              <input
                id="modal-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className={inputClass}
                disabled={loading}
                required
              />
            </div>

            <div>
              <label htmlFor="modal-password" className="block text-xs text-text-secondary mb-1.5 font-mono uppercase tracking-wider">
                Password
              </label>
              <div className="relative">
                <input
                  id="modal-password"
                  type={showPass ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className={`${inputClass} pr-10`}
                  disabled={loading}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-secondary transition-colors"
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                >
                  {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 bg-primary disabled:opacity-50 text-bg-base font-display font-semibold text-sm rounded-lg px-4 py-2.5 btn-neon-primary"
            >
              {loading ? (
                <span className="w-4 h-4 border-2 border-bg-base/30 border-t-bg-base rounded-full animate-spin" />
              ) : (
                <LogIn size={15} />
              )}
              {loading ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleSignup} className="w-full space-y-3.5" noValidate>
            <div>
              <label htmlFor="modal-signup-email" className="block text-xs text-text-secondary mb-1.5 font-mono uppercase tracking-wider">
                Email
              </label>
              <input
                id="modal-signup-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className={inputClass}
                disabled={loading}
                required
              />
            </div>

            <div>
              <label htmlFor="modal-signup-password" className="block text-xs text-text-secondary mb-1.5 font-mono uppercase tracking-wider">
                Password
              </label>
              <div className="relative">
                <input
                  id="modal-signup-password"
                  type={showPass ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min. 8 characters"
                  className={`${inputClass} pr-10`}
                  disabled={loading}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-secondary transition-colors"
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                >
                  {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="modal-signup-confirm" className="block text-xs text-text-secondary mb-1.5 font-mono uppercase tracking-wider">
                Confirm Password
              </label>
              <input
                id="modal-signup-confirm"
                type={showPass ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat password"
                className={inputClass}
                disabled={loading}
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 bg-primary disabled:opacity-50 text-bg-base font-display font-semibold text-sm rounded-lg px-4 py-2.5 btn-neon-primary"
            >
              {loading ? (
                <span className="w-4 h-4 border-2 border-bg-base/30 border-t-bg-base rounded-full animate-spin" />
              ) : (
                <UserPlus size={15} />
              )}
              {loading ? 'Creating account…' : 'Create account'}
            </button>
          </form>
        )}

        <p className="text-xs text-text-muted font-mono">
          {view === 'login' ? (
            <>
              No account?{' '}
              <button
                onClick={() => switchView('signup')}
                className="text-primary hover:opacity-80 transition-opacity font-medium"
              >
                Sign up free
              </button>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <button
                onClick={() => switchView('login')}
                className="text-primary hover:opacity-80 transition-opacity font-medium"
              >
                Sign in
              </button>
            </>
          )}
        </p>
      </div>
    </Modal>
  );
}
