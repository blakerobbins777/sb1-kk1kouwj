import { useState, FormEvent } from 'react';
import { Eye, EyeOff, UserPlus } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useTheme } from '../../contexts/ThemeContext';

interface SignupFormProps {
  onSwitchToLogin: () => void;
}

export function SignupForm({ onSwitchToLogin }: SignupFormProps) {
  const { signUp, signIn } = useAuth();
  const { addToast } = useToast();
  const { theme } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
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
      onSwitchToLogin();
    }
  };

  const logoBackground =
    (theme || 'dark') === 'light'
      ? '/PromptStudios_Logo_Horizontal_White_Neon_Border.png'
      : '/PromptStudios℠_Logo_Horizontal_Website_Background_Black.png';

  return (
    <div className="flex flex-col items-center justify-center min-h-dvh bg-bg-base px-4">
      <div className="w-full max-w-sm animate-slide-up">
        <div className="mb-8 text-center">
          <div className="inline-flex items-center mb-6">
            <img
              src={logoBackground}
              alt="PromptStudios℠"
              className="h-10 w-auto object-contain"
            />
          </div>
          <h1 className="font-display font-bold text-2xl text-text-primary mb-1">
            Create your account
          </h1>
          <p className="text-sm text-text-muted font-mono">
            Start engineering prompts in seconds
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="signup-email"
              className="block text-xs text-text-secondary mb-1.5 font-mono uppercase tracking-wider"
            >
              Email
            </label>
            <input
              id="signup-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full bg-bg-surface border border-border-base rounded-lg px-3.5 py-2.5 text-sm font-mono text-text-primary placeholder-text-muted focus:border-primary focus:outline-none transition-colors neon-input"
              disabled={loading}
              required
            />
          </div>

          <div>
            <label
              htmlFor="signup-password"
              className="block text-xs text-text-secondary mb-1.5 font-mono uppercase tracking-wider"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="signup-password"
                type={showPass ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min. 8 characters"
                className="w-full bg-bg-surface border border-border-base rounded-lg px-3.5 py-2.5 pr-10 text-sm font-mono text-text-primary placeholder-text-muted focus:border-primary focus:outline-none transition-colors neon-input"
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
            <label
              htmlFor="signup-confirm"
              className="block text-xs text-text-secondary mb-1.5 font-mono uppercase tracking-wider"
            >
              Confirm Password
            </label>
            <input
              id="signup-confirm"
              type={showPass ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repeat password"
              className="w-full bg-bg-surface border border-border-base rounded-lg px-3.5 py-2.5 text-sm font-mono text-text-primary placeholder-text-muted focus:border-primary focus:outline-none transition-colors neon-input"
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

        <p className="mt-6 text-center text-xs text-text-muted font-mono">
          Already have an account?{' '}
          <button
            onClick={onSwitchToLogin}
            className="text-primary hover:opacity-80 transition-opacity font-medium"
          >
            Sign in
          </button>
        </p>

        <p className="mt-3 text-center text-xs text-text-muted font-mono">
          By creating an account you agree to our{' '}
          <a
            href="/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-text-secondary transition-colors underline underline-offset-2"
          >
            Privacy Policy &amp; Terms
          </a>
        </p>
      </div>
    </div>
  );
}
