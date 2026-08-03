import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CreditCard, Calendar, User, ArrowLeft, LogOut, AlertTriangle, ExternalLink } from 'lucide-react';
import { Footer } from '../components/Common/Footer';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useTheme } from '../contexts/ThemeContext';
import { ProtectedRoute } from '../components/auth/ProtectedRoute';
import { getUserSubscription, createPortalSession, SubscriptionData } from '../lib/stripe';
import { getProductByPriceId, formatPrice } from '../stripe-config';

const STATUS_STYLES: Record<string, { bg: string; border: string; color: string }> = {
  active: {
    bg: 'rgba(57,255,20,0.08)',
    border: 'rgba(57,255,20,0.3)',
    color: '#39FF14',
  },
  trialing: {
    bg: 'rgba(0,200,255,0.08)',
    border: 'rgba(0,200,255,0.3)',
    color: '#00C8FF',
  },
  past_due: {
    bg: 'rgba(255,184,0,0.08)',
    border: 'rgba(255,184,0,0.3)',
    color: '#FFB800',
  },
  canceled: {
    bg: 'rgba(255,59,59,0.08)',
    border: 'rgba(255,59,59,0.3)',
    color: '#FF3B3B',
  },
  incomplete: {
    bg: 'rgba(255,59,59,0.08)',
    border: 'rgba(255,59,59,0.3)',
    color: '#FF3B3B',
  },
  unpaid: {
    bg: 'rgba(255,59,59,0.08)',
    border: 'rgba(255,59,59,0.3)',
    color: '#FF3B3B',
  },
};

const defaultStatus = {
  bg: 'rgba(255,255,255,0.04)',
  border: 'rgba(255,255,255,0.1)',
  color: 'var(--color-text-muted)',
};

function formatDate(timestamp: number | null) {
  if (!timestamp) return 'N/A';
  return new Date(timestamp * 1000).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export function Account() {
  const { user, signOut } = useAuth();
  const { addToast } = useToast();
  const { theme } = useTheme();
  const [subscription, setSubscription] = useState<SubscriptionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [signingOut, setSigningOut] = useState(false);
  const [portalLoading, setPortalLoading] = useState(false);

  useEffect(() => {
    async function fetchSubscription() {
      try {
        const sub = await getUserSubscription();
        setSubscription(sub);
      } catch (error) {
        console.error('Error fetching subscription:', error);
      } finally {
        setLoading(false);
      }
    }
    fetchSubscription();
  }, []);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      window.location.href = '/';
    } catch (error) {
      console.error('Error signing out:', error);
      setSigningOut(false);
    }
  };

  const handleManageSubscription = async () => {
    setPortalLoading(true);
    try {
      const url = await createPortalSession();
      window.location.href = url;
    } catch (error) {
      console.error('Error opening billing portal:', error);
      addToast('Could not open billing portal. Please try again.', 'error');
      setPortalLoading(false);
    }
  };

  const statusStyle = subscription
    ? (STATUS_STYLES[subscription.subscription_status] ?? defaultStatus)
    : defaultStatus;

  const product = subscription?.price_id ? getProductByPriceId(subscription.price_id) : null;
  const planName = product
    ? product.name.replace('PromptStudio℠ ', '').replace(' Plan', '')
    : 'No active plan';

  const isActiveSubscription = subscription &&
    ['active', 'trialing', 'past_due'].includes(subscription.subscription_status);

  const logoBackground =
    (theme || 'dark') === 'light'
      ? '/PromptStudios_Logo_Horizontal_White_Neon_Border.png'
      : '/PromptStudios℠_Logo_Horizontal_Website_Background_Black.png';

  return (
    <ProtectedRoute>
      <div className="min-h-dvh bg-bg-base flex flex-col">
        <header className="flex-shrink-0 border-b border-border-base bg-bg-surface">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
            <Link
              to="/"
              className="flex items-center gap-2 text-xs font-mono text-text-muted hover:text-text-primary transition-colors"
            >
              <ArrowLeft size={14} />
              Back
            </Link>
            <img
              src={logoBackground}
              alt="PromptStudios℠"
              className="h-7 w-auto object-contain"
            />
            <button
              onClick={handleSignOut}
              disabled={signingOut}
              className="flex items-center gap-1.5 text-xs font-mono text-text-muted hover:text-text-primary transition-colors disabled:opacity-50"
            >
              <LogOut size={13} />
              {signingOut ? 'Signing out…' : 'Sign Out'}
            </button>
          </div>
        </header>

        <main className="flex-1 py-12 px-4">
          <div className="max-w-4xl mx-auto">
            <div className="mb-8">
              <h1 className="text-2xl font-display font-bold text-text-primary mb-1">Account Settings</h1>
              <p className="text-xs font-mono text-text-muted">Manage your subscription and account details</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
              <div
                className="rounded-2xl p-6"
                style={{
                  background: 'rgba(255,255,255,0.02)',
                  border: '1px solid rgba(255,255,255,0.08)',
                }}
              >
                <div className="flex items-center gap-2 mb-5">
                  <div
                    className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
                    style={{ background: 'rgba(0,200,255,0.1)', border: '1px solid rgba(0,200,255,0.25)' }}
                  >
                    <User size={13} style={{ color: '#00C8FF' }} />
                  </div>
                  <h2 className="text-sm font-display font-bold text-text-primary">Account Information</h2>
                </div>
                <div className="space-y-4">
                  <div>
                    <p className="text-xs font-mono text-text-muted mb-1 uppercase tracking-wider">Email Address</p>
                    <p className="text-sm font-mono text-text-primary break-all">{user?.email}</p>
                  </div>
                  <div>
                    <p className="text-xs font-mono text-text-muted mb-1 uppercase tracking-wider">User ID</p>
                    <p
                      className="text-xs font-mono text-text-muted break-all px-2.5 py-1.5 rounded-lg"
                      style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}
                    >
                      {user?.id}
                    </p>
                  </div>
                </div>
              </div>

              <div
                className="rounded-2xl p-6"
                style={{
                  background: 'rgba(255,255,255,0.02)',
                  border: '1px solid rgba(255,255,255,0.08)',
                }}
              >
                <div className="flex items-center gap-2 mb-5">
                  <div
                    className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
                    style={{ background: 'rgba(0,200,255,0.1)', border: '1px solid rgba(0,200,255,0.25)' }}
                  >
                    <CreditCard size={13} style={{ color: '#00C8FF' }} />
                  </div>
                  <h2 className="text-sm font-display font-bold text-text-primary">Subscription</h2>
                </div>

                {loading ? (
                  <div className="flex items-center justify-center py-8">
                    <div
                      className="w-7 h-7 rounded-full border-2 border-t-transparent animate-spin"
                      style={{ borderColor: 'rgba(0,200,255,0.3)', borderTopColor: '#00C8FF' }}
                    />
                  </div>
                ) : subscription ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-mono text-text-muted mb-1 uppercase tracking-wider">Plan</p>
                        <p className="text-sm font-display font-semibold text-text-primary">{planName}</p>
                        {product && (
                          <p className="text-xs font-mono text-text-muted">
                            {formatPrice(product.price, product.currency)}/month
                          </p>
                        )}
                      </div>
                      <span
                        className="text-xs font-mono font-semibold px-2.5 py-1 rounded-full capitalize"
                        style={{
                          background: statusStyle.bg,
                          border: `1px solid ${statusStyle.border}`,
                          color: statusStyle.color,
                        }}
                      >
                        {subscription.subscription_status}
                      </span>
                    </div>

                    {subscription.current_period_end && (
                      <div>
                        <p className="text-xs font-mono text-text-muted mb-1 uppercase tracking-wider">
                          {subscription.cancel_at_period_end ? 'Expires On' : 'Next Billing Date'}
                        </p>
                        <div className="flex items-center gap-2 text-sm font-mono text-text-secondary">
                          <Calendar size={13} style={{ color: '#00C8FF' }} />
                          {formatDate(subscription.current_period_end)}
                        </div>
                      </div>
                    )}

                    {subscription.cancel_at_period_end && (
                      <div
                        className="flex items-start gap-2.5 p-3 rounded-xl text-xs font-mono"
                        style={{
                          background: 'rgba(255,184,0,0.06)',
                          border: '1px solid rgba(255,184,0,0.25)',
                          color: '#FFB800',
                        }}
                      >
                        <AlertTriangle size={13} className="flex-shrink-0 mt-0.5" />
                        Subscription ends {formatDate(subscription.current_period_end)}. Access continues until then.
                      </div>
                    )}

                    {isActiveSubscription && (
                      <button
                        onClick={handleManageSubscription}
                        disabled={portalLoading}
                        className="w-full flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-display font-bold transition-all disabled:opacity-50"
                        style={{
                          background: 'transparent',
                          color: '#00C8FF',
                          border: '1px solid rgba(0,200,255,0.4)',
                        }}
                      >
                        {portalLoading ? (
                          <span className="w-3.5 h-3.5 border-2 border-current/30 border-t-current rounded-full animate-spin" />
                        ) : (
                          <ExternalLink size={12} />
                        )}
                        {portalLoading ? 'Opening portal…' : 'Manage / Cancel Subscription'}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-6 gap-4">
                    <p className="text-sm font-mono text-text-muted text-center">No active subscription.</p>
                    <Link
                      to="/pricing"
                      className="px-5 py-2 rounded-xl text-xs font-display font-bold transition-all"
                      style={{
                        background: 'linear-gradient(135deg, #00C8FF, #39FF14)',
                        color: '#000',
                        boxShadow: '0 0 16px rgba(0,200,255,0.3)',
                      }}
                    >
                      View Plans
                    </Link>
                  </div>
                )}
              </div>
            </div>

            <div
              className="rounded-2xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
              style={{
                background: 'rgba(255,255,255,0.02)',
                border: '1px solid rgba(255,255,255,0.08)',
              }}
            >
              <div>
                <h2 className="text-sm font-display font-bold text-text-primary mb-1">Account Actions</h2>
                <p className="text-xs font-mono text-text-muted">
                  Need help?{' '}
                  <a href="mailto:support@promptstudios.org" className="text-primary hover:underline">
                    Contact support
                  </a>
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  to="/pricing"
                  className="px-4 py-2 rounded-xl text-xs font-display font-bold transition-all"
                  style={{
                    background: 'transparent',
                    color: '#00C8FF',
                    border: '1px solid rgba(0,200,255,0.4)',
                  }}
                >
                  Change Plan
                </Link>
                <button
                  onClick={handleSignOut}
                  disabled={signingOut}
                  className="px-4 py-2 rounded-xl text-xs font-display font-bold transition-all disabled:opacity-50 flex items-center gap-1.5"
                  style={{
                    background: 'rgba(255,59,59,0.08)',
                    color: '#FF3B3B',
                    border: '1px solid rgba(255,59,59,0.3)',
                  }}
                >
                  <LogOut size={12} />
                  {signingOut ? 'Signing out…' : 'Sign Out'}
                </button>
              </div>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    </ProtectedRoute>
  );
}
