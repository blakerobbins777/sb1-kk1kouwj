import { useState, FormEvent } from 'react';
import { Eye, EyeOff, LogIn } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useTheme } from '../../contexts/ThemeContext';

interface LoginFormProps {
  onSwitchToSignup: () => void;
}

export function LoginForm({ onSwitchToSignup }: LoginFormProps) {
  const { signIn } = useAuth();
  const { addToast } = useToast();
  const { theme } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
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
            Welcome back
          </h1>
          <p className="text-sm text-text-muted font-mono">
            Sign in to your workspace
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="login-email"
              className="block text-xs text-text-secondary mb-1.5 font-mono uppercase tracking-wider"
            >
              Email
            </label>
            <input
              id="login-email"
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
              htmlFor="login-password"
              className="block text-xs text-text-secondary mb-1.5 font-mono uppercase tracking-wider"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="login-password"
                type={showPass ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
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

        <p className="mt-6 text-center text-xs text-text-muted font-mono">
          No account?{' '}
          <button
            onClick={onSwitchToSignup}
            className="text-primary hover:opacity-80 transition-opacity font-medium"
          >
            Create one
          </button>
        </p>
      </div>
    </div>
  );
}
