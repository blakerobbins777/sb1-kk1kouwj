import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, ArrowLeft, Sparkles } from 'lucide-react';
import { Footer } from '../components/Common/Footer';
import { STRIPE_PRODUCTS, formatPrice } from '../stripe-config';
import { createCheckoutSession } from '../lib/stripe';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useTheme } from '../contexts/ThemeContext';

const PLAN_DESCRIPTIONS: Record<string, string> = {
  'price_1TLEF0DeLfCuJJ3McIZD6md5':
    '10 prompts per month. Get started with structured prompt engineering across 40+ AI platforms with essential templates and guided optimization.',
  'price_1TLEGwDeLfCuJJ3M6PnoHR5i':
    '20 prompts per month. Scale your workflow with advanced prompt systems, full template access, and prompt history for consistent output.',
  'price_1TLEJDDeLfCuJJ3MO0riogO7':
    'Unlimited prompts. Full access to all platforms, early feature releases, and priority support for power users and high-volume workflows.',
};

const PLAN_FEATURES: Record<string, string[]> = {
  'price_1TLEF0DeLfCuJJ3McIZD6md5': [
    '10 prompts per month',
    'Access to 40+ AI platforms',
    'Core template library',
    'Email support',
  ],
  'price_1TLEGwDeLfCuJJ3M6PnoHR5i': [
    '20 prompts per month',
    'Access to 40+ AI platforms',
    'Full template library',
    'Prompt history',
    'Priority support',
  ],
  'price_1TLEJDDeLfCuJJ3MO0riogO7': [
    'Unlimited prompts',
    'Access to 40+ AI platforms',
    'Full template library',
    'Prompt history',
    'Early access to new features',
    'Dedicated priority support',
  ],
};

const PRO_PRICE_ID = 'price_1TLEGwDeLfCuJJ3M6PnoHR5i';

export function Pricing() {
  const [loadingPriceId, setLoadingPriceId] = useState<string | null>(null);
  const { user } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const { theme } = useTheme();

  const handleSubscribe = async (priceId: string) => {
    if (!user) {
      navigate('/login');
      return;
    }

    setLoadingPriceId(priceId);
    try {
      const url = await createCheckoutSession(priceId, 'subscription');
      window.location.href = url;
    } catch (error) {
      console.error('Error creating checkout session:', error);
      addToast('Failed to start checkout. Please try again.', 'error');
    } finally {
      setLoadingPriceId(null);
    }
  };

  const logoBackground =
    (theme || 'dark') === 'light'
      ? '/PromptStudios_Logo_Horizontal_White_Neon_Border.png'
      : '/PromptStudios℠_Logo_Horizontal_Website_Background_Black.png';

  return (
    <div className="min-h-dvh bg-bg-base flex flex-col">
      <header className="flex-shrink-0 border-b border-border-base bg-bg-surface">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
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
            className="h-12 w-auto object-contain"
          />
          <div className="flex items-center gap-3">
            {user ? (
              <span className="text-xs font-mono text-text-muted truncate max-w-[160px]">{user.email}</span>
            ) : (
              <>
                <Link
                  to="/login"
                  className="text-xs font-mono text-text-secondary hover:text-text-primary transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/signup"
                  className="text-xs font-display font-semibold px-3 py-1.5 rounded-lg bg-primary text-bg-base btn-neon-primary"
                >
                  Sign Up
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 py-14 px-4">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <div className="inline-flex items-center gap-2 mb-4 px-3 py-1.5 rounded-full text-xs font-mono font-semibold border"
              style={{
                background: 'rgba(0,200,255,0.06)',
                borderColor: 'rgba(0,200,255,0.25)',
                color: '#00C8FF',
              }}
            >
              <Sparkles size={11} />
              Upgrade your workflow
            </div>
            <h1 className="text-4xl font-display font-bold text-text-primary mb-3 tracking-tight">
              Choose Your Plan
            </h1>
            <p className="text-base font-mono text-text-muted max-w-md mx-auto">
              Engineer optimized prompts for 40+ AI platforms. Start free, upgrade when you're ready.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {STRIPE_PRODUCTS.map((product) => {
              const isPro = product.priceId === PRO_PRICE_ID;
              const features = PLAN_FEATURES[product.priceId] ?? [];
              const isLoading = loadingPriceId === product.priceId;
              const planName = product.name.replace('PromptStudio℠ ', '').replace(' Plan', '');

              return (
                <div
                  key={product.priceId}
                  className="relative rounded-2xl p-7 flex flex-col"
                  style={{
                    background: isPro ? 'rgba(0,200,255,0.04)' : 'rgba(255,255,255,0.02)',
                    border: isPro
                      ? '2px solid rgba(0,200,255,0.55)'
                      : '1px solid rgba(255,255,255,0.08)',
                    boxShadow: isPro ? '0 0 40px rgba(0,200,255,0.1)' : 'none',
                  }}
                >
                  {isPro && (
                    <div
                      className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-widest whitespace-nowrap"
                      style={{
                        background: 'linear-gradient(90deg, #00C8FF, #39FF14)',
                        color: '#000',
                        boxShadow: '0 0 16px rgba(0,200,255,0.5)',
                      }}
                    >
                      Most Popular
                    </div>
                  )}

                  <div className="mb-6">
                    <h3 className="text-xl font-display font-bold text-text-primary mb-1">{planName}</h3>
                    <p className="text-xs font-mono text-text-muted">{PLAN_DESCRIPTIONS[product.priceId] ?? product.description}</p>
                  </div>

                  <div className="mb-7">
                    <span
                      className="text-4xl font-display font-bold leading-none"
                      style={{ color: isPro ? '#00C8FF' : 'var(--color-text)' }}
                    >
                      {formatPrice(product.price, product.currency)}
                    </span>
                    <span className="text-sm font-mono text-text-muted ml-1">/month</span>
                  </div>

                  <ul className="flex flex-col gap-2.5 mb-8 flex-1">
                    {features.map((feature) => (
                      <li key={feature} className="flex items-center gap-2.5 text-sm font-mono text-text-secondary">
                        <Check
                          size={13}
                          className="flex-shrink-0"
                          style={{ color: isPro ? '#00C8FF' : 'var(--color-success)' }}
                        />
                        {feature}
                      </li>
                    ))}
                  </ul>

                  <button
                    onClick={() => handleSubscribe(product.priceId)}
                    disabled={loadingPriceId !== null}
                    className="w-full py-2.5 rounded-xl text-sm font-display font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    style={isPro ? {
                      background: 'linear-gradient(135deg, #00C8FF, #39FF14)',
                      color: '#000',
                      boxShadow: loadingPriceId ? 'none' : '0 0 20px rgba(0,200,255,0.45)',
                    } : {
                      background: 'transparent',
                      color: '#00C8FF',
                      border: '1px solid rgba(0,200,255,0.4)',
                    }}
                  >
                    {isLoading ? 'Redirecting…' : 'Get Started'}
                  </button>
                </div>
              );
            })}
          </div>

          <p className="mt-10 text-center text-xs font-mono text-text-muted">
            All plans include 40+ AI platforms and ongoing updates. Cancel anytime.{' '}
            <a href="mailto:support@promptstudios.org" className="text-primary hover:underline">
              Contact support
            </a>
            {' '}·{' '}
            <Link to="/privacy" className="hover:text-text-secondary transition-colors">
              Privacy &amp; Terms
            </Link>
          </p>
        </div>
      </main>
      <Footer />
    </div>
  );
}
