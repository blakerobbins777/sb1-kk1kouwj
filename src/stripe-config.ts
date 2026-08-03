export interface StripeProduct {
  priceId: string;
  name: string;
  description: string;
  price: number;
  currency: string;
  mode: 'subscription' | 'payment';
}

export const STRIPE_PRODUCTS: StripeProduct[] = [
  {
    priceId: 'price_1TLEF0DeLfCuJJ3McIZD6md5',
    name: 'PromptStudio℠ BASIC Plan',
    description: 'Unlimited AI prompts. Access all 40+ AI platforms including ChatGPT, Claude, Gemini, Midjourney, and more. Perfect for individuals exploring prompt engineering.',
    price: 3.98,
    currency: 'usd',
    mode: 'subscription'
  },
  {
    priceId: 'price_1TLEGwDeLfCuJJ3M6PnoHR5i',
    name: 'PromptStudio℠ PRO Plan',
    description: 'Unlimited AI prompts. Full access to all 40+ AI platforms, the complete template library, and full prompt history. Ideal for professionals and content creators.',
    price: 7.98,
    currency: 'usd',
    mode: 'subscription'
  },
  {
    priceId: 'price_1TLEJDDeLfCuJJ3MO0riogO7',
    name: 'PromptStudio℠ EXPERT Plan',
    description: 'Unlimited AI prompts. Complete access to all 40+ platforms, full template library, prompt history, and priority support. Built for power users who demand the best.',
    price: 14.98,
    currency: 'usd',
    mode: 'subscription'
  }
];

export function getProductByPriceId(priceId: string): StripeProduct | undefined {
  return STRIPE_PRODUCTS.find(product => product.priceId === priceId);
}

export function formatPrice(price: number, currency: string): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency.toUpperCase(),
  }).format(price);
}