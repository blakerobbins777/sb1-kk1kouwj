import { supabase } from '../utils/supabase';

export interface SubscriptionData {
  subscription_status: string;
  price_id: string | null;
  current_period_start: number | null;
  current_period_end: number | null;
  cancel_at_period_end: boolean;
}

export async function createCheckoutSession(priceId: string, mode: 'subscription' | 'payment' = 'subscription') {
  const { data: refreshed } = await supabase.auth.refreshSession();
  const session = refreshed.session ?? (await supabase.auth.getSession()).data.session;

  if (!session?.access_token) {
    throw new Error('No valid session found. Please log in again.');
  }

  const successUrl = `${window.location.origin}/success?session_id={CHECKOUT_SESSION_ID}`;
  const cancelUrl = `${window.location.origin}/pricing`;

  const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/stripe-checkout`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${session.access_token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      price_id: priceId,
      success_url: successUrl,
      cancel_url: cancelUrl,
      mode,
    }),
  });

  if (!response.ok) {
    let message = `Checkout failed (HTTP ${response.status})`;
    try {
      const body = await response.json();
      if (body?.error) message = body.error;
    } catch {
      // body was not JSON
    }
    throw new Error(message);
  }

  const { url } = await response.json();
  return url;
}

export async function createPortalSession(): Promise<string> {
  const { data: refreshed } = await supabase.auth.refreshSession();
  const session = refreshed.session ?? (await supabase.auth.getSession()).data.session;

  if (!session?.access_token) {
    throw new Error('No valid session found. Please log in again.');
  }

  const returnUrl = `${window.location.origin}/account`;

  const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/stripe-portal`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${session.access_token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ return_url: returnUrl }),
  });

  if (!response.ok) {
    let message = `Portal request failed (HTTP ${response.status})`;
    try {
      const body = await response.json();
      if (body?.error) message = body.error;
    } catch {
      // body was not JSON
    }
    throw new Error(message);
  }

  const { url } = await response.json();
  return url;
}

export async function getUserSubscription(): Promise<SubscriptionData | null> {
  const { data, error } = await supabase
    .from('stripe_user_subscriptions')
    .select('subscription_status, price_id, current_period_start, current_period_end, cancel_at_period_end')
    .maybeSingle();

  if (error) {
    console.error('Error fetching subscription:', error);
    return null;
  }

  return data;
}