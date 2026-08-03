import { useState, useEffect, useRef } from 'react';
import { X, Check, Loader2, Tag, ChevronDown, ChevronUp } from 'lucide-react';
import { STRIPE_PRODUCTS, formatPrice } from '../../stripe-config';
import { createCheckoutSession } from '../../lib/stripe';
import type { PromoRedeemResult } from '../../utils/supabase';
import { useTheme } from '../../contexts/ThemeContext';

const PLAN_FEATURES: Record<string, string[]> = {
  'price_1TLEF0DeLfCuJJ3McIZD6md5': [
    'Unlimited AI prompts',
    'All 40+ AI platforms',
    'Core template library',
    'Email support',
  ],
  'price_1TLEGwDeLfCuJJ3M6PnoHR5i': [
    'Unlimited AI prompts',
    'All 40+ AI platforms',
    'Full template library',
    'Prompt history',
    'Priority support',
  ],
  'price_1TLEJDDeLfCuJJ3MO0riogO7': [
    'Unlimited AI prompts',
    'All 40+ AI platforms',
    'Full template library',
    'Prompt history',
    'Early access to new features',
    'Dedicated priority support',
  ],
};

const PRO_PRICE_ID = 'price_1TLEGwDeLfCuJJ3M6PnoHR5i';

type PromoStatus = 'idle' | 'loading' | PromoRedeemResult;

interface UpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRedeemPromoCode?: (code: string) => Promise<PromoRedeemResult>;
}

export function UpgradeModal({ isOpen, onClose, onRedeemPromoCode }: UpgradeModalProps) {
  const { theme } = useTheme();
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState('');
  const [showPromo, setShowPromo] = useState(false);
  const [promoCode, setPromoCode] = useState('');
  const [promoStatus, setPromoStatus] = useState<PromoStatus>('idle');
  const promoInputRef = useRef<HTMLInputElement>(null);
  const staffCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setShowPromo(false);
      setPromoCode('');
      setPromoStatus('idle');
      setCheckoutError('');
      setLoadingId(null);
      if (staffCloseTimerRef.current) clearTimeout(staffCloseTimerRef.current);
    }
  }, [isOpen]);

  useEffect(() => {
    if (showPromo && promoInputRef.current) {
      promoInputRef.current.focus();
    }
  }, [showPromo]);

  if (!isOpen) return null;

  const handleCheckout = async (priceId: string) => {
    setLoadingId(priceId);
    setCheckoutError('');
    try {
      const url = await createCheckoutSession(priceId, 'subscription');
      window.location.href = url;
    } catch (err: any) {
      setCheckoutError(err.message ?? 'Checkout failed. Please try again.');
    } finally {
      setLoadingId(null);
    }
  };

  const handleApplyPromo = async () => {
    if (!promoCode.trim() || !onRedeemPromoCode || promoStatus === 'loading') return;
    setPromoStatus('loading');
    const result = await onRedeemPromoCode(promoCode);
    setPromoStatus(result);

    if (result === 'success_staff') {
      staffCloseTimerRef.current = setTimeout(() => {
        onClose();
      }, 1500);
    }
  };

  const handlePromoKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') handleApplyPromo();
  };

  const promoResultMessage: Record<Exclude<PromoStatus, 'idle' | 'loading'>, string> = {
    success_bonus: '10 prompts added to your account!',
    success_staff: 'Staff access granted — enjoy unlimited use!',
    already_redeemed: 'You have already redeemed this code.',
    invalid: 'Invalid or inactive promo code.',
  };

  const isPromoSuccess = promoStatus === 'success_bonus' || promoStatus === 'success_staff';
  const isPromoError = promoStatus === 'already_redeemed' || promoStatus === 'invalid';

  const logoBackground =
    (theme || 'dark') === 'light'
      ? '/PromptStudios_Logo_Horizontal_White_Neon_Border.png'
      : '/PromptStudios℠_Logo_Horizontal_Website_Background_Black.png';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.65)' }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="relative w-full rounded-xl overflow-auto"
        style={{
          maxWidth: '680px',
          maxHeight: '88vh',
          background: '#0D0D17',
          border: '2px solid rgba(0,200,255,0.45)',
          boxShadow: '0 0 60px rgba(0,200,255,0.2), 0 25px 50px rgba(0,0,0,0.7)',
        }}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-text-muted hover:text-text-primary transition-colors z-10"
          aria-label="Close"
        >
          <X size={20} />
        </button>

        <div className="p-8">
          {/* Header */}
          <div className="text-center mb-7">
            <div className="inline-flex items-center justify-center mb-4">
              <img
                src={logoBackground}
                alt="PromptStudios℠"
                className="h-10 w-auto object-contain"
              />
            </div>
            <h2 className="text-2xl font-display font-bold text-text-primary mb-2">
              Upgrade to Continue
            </h2>
            <p className="text-sm font-mono text-text-muted">
              You've used all your free prompts. Choose a plan to keep engineering.
            </p>
          </div>

          {/* Checkout error */}
          {checkoutError && (
            <div
              className="mb-5 px-4 py-3 rounded-lg text-sm font-mono text-center"
              style={{ background: 'rgba(255,45,120,0.12)', border: '1px solid rgba(255,45,120,0.4)', color: '#FF2D78' }}
            >
              {checkoutError}
            </div>
          )}

          {/* Pricing cards */}
          <div className="flex flex-col gap-3 mb-6">
            {STRIPE_PRODUCTS.map((product) => {
              const isPro = product.priceId === PRO_PRICE_ID;
              const features = PLAN_FEATURES[product.priceId] ?? [];
              const isLoading = loadingId === product.priceId;
              const planName = product.name.replace('PromptStudio℠ ', '').replace(' Plan', '');

              return (
                <div
                  key={product.priceId}
                  className="relative rounded-xl p-5"
                  style={{
                    background: isPro ? 'rgba(0,200,255,0.04)' : 'rgba(255,255,255,0.02)',
                    border: isPro ? '2px solid rgba(0,200,255,0.6)' : '1px solid rgba(255,255,255,0.08)',
                    boxShadow: isPro ? '0 0 24px rgba(0,200,255,0.12)' : 'none',
                  }}
                >
                  {isPro && (
                    <div
                      className="absolute -top-3 left-5 px-3 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-widest"
                      style={{
                        background: 'linear-gradient(90deg, #00C8FF, #39FF14)',
                        color: '#000',
                        boxShadow: '0 0 12px rgba(0,200,255,0.5)',
                      }}
                    >
                      Most Popular
                    </div>
                  )}

                  <div className="flex items-center gap-4">
                    <div className="flex-1 min-w-0">
                      <h3 className="text-base font-display font-bold text-text-primary mb-2.5">
                        {planName}
                      </h3>
                      <ul className="flex flex-col gap-1.5">
                        {features.map((f) => (
                          <li key={f} className="flex items-center gap-2 text-xs font-mono text-text-muted">
                            <Check size={11} className="flex-shrink-0 text-[color:var(--color-success)]" />
                            {f}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="flex flex-col items-end gap-3 flex-shrink-0">
                      <div className="text-right">
                        <div className="text-2xl font-display font-bold text-primary leading-none">
                          {formatPrice(product.price, product.currency)}
                        </div>
                        <div className="text-xs font-mono text-text-muted mt-0.5">/month</div>
                      </div>
                      <button
                        onClick={() => handleCheckout(product.priceId)}
                        disabled={loadingId !== null}
                        className="px-4 py-2 rounded-lg text-xs font-display font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                        style={isPro ? {
                          background: 'linear-gradient(135deg, #00C8FF, #39FF14)',
                          color: '#000',
                          boxShadow: loadingId ? 'none' : '0 0 16px rgba(0,200,255,0.5)',
                        } : {
                          background: 'transparent',
                          color: '#00C8FF',
                          border: '1px solid rgba(0,200,255,0.4)',
                        }}
                      >
                        {isLoading ? 'Redirecting…' : 'Choose Plan'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Promo code section */}
          {onRedeemPromoCode && (
            <div className="mb-5">
              <button
                onClick={() => {
                  setShowPromo((v) => !v);
                  if (promoStatus !== 'idle') {
                    setPromoStatus('idle');
                    setPromoCode('');
                  }
                }}
                className="flex items-center gap-1.5 mx-auto text-xs font-mono transition-colors"
                style={{ color: 'rgba(0,200,255,0.6)' }}
                onMouseEnter={(e) => (e.currentTarget.style.color = 'rgba(0,200,255,1)')}
                onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(0,200,255,0.6)')}
              >
                <Tag size={11} />
                Have a promo code?
                {showPromo ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
              </button>

              {showPromo && (
                <div className="mt-3 flex flex-col gap-2">
                  <div className="flex gap-2">
                    <input
                      ref={promoInputRef}
                      type="text"
                      value={promoCode}
                      onChange={(e) => {
                        setPromoCode(e.target.value);
                        if (promoStatus !== 'idle' && promoStatus !== 'loading') setPromoStatus('idle');
                      }}
                      onKeyDown={handlePromoKeyDown}
                      placeholder="Enter promo code"
                      disabled={promoStatus === 'loading' || isPromoSuccess}
                      className="flex-1 px-3 py-2 rounded-lg text-sm font-mono text-text-primary placeholder-text-muted outline-none transition-all disabled:opacity-50"
                      style={{
                        background: 'rgba(255,255,255,0.04)',
                        border: '1px solid rgba(0,200,255,0.25)',
                      }}
                      onFocus={(e) => (e.currentTarget.style.borderColor = 'rgba(0,200,255,0.6)')}
                      onBlur={(e) => (e.currentTarget.style.borderColor = 'rgba(0,200,255,0.25)')}
                    />
                    <button
                      onClick={handleApplyPromo}
                      disabled={!promoCode.trim() || promoStatus === 'loading' || isPromoSuccess}
                      className="px-4 py-2 rounded-lg text-xs font-display font-bold transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5 whitespace-nowrap"
                      style={{
                        background: 'rgba(0,200,255,0.12)',
                        color: '#00C8FF',
                        border: '1px solid rgba(0,200,255,0.35)',
                      }}
                    >
                      {promoStatus === 'loading' ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        'Apply'
                      )}
                    </button>
                  </div>

                  {(isPromoSuccess || isPromoError) && (
                    <p
                      className="text-xs font-mono text-center"
                      style={{ color: isPromoSuccess ? '#39FF14' : '#FF2D78' }}
                    >
                      {promoResultMessage[promoStatus as Exclude<PromoStatus, 'idle' | 'loading'>]}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Footer */}
          <div
            className="text-center pt-5 text-xs font-mono text-text-muted"
            style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}
          >
            <p className="mb-1">All plans include 40+ AI platforms and ongoing updates.</p>
            <p>
              Questions?{' '}
              <a
                href="mailto:support@promptstudios.org"
                className="text-primary hover:underline"
              >
                Contact support
              </a>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
