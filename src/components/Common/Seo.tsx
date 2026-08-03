import { useEffect } from 'react';
import { SITE_URL, ORG_NAME } from '../../utils/legalConfig';

interface JsonLdWebPage {
  '@context': 'https://schema.org';
  '@type': 'WebPage';
  name: string;
  description: string;
  url: string;
  publisher?: {
    '@type': 'Organization';
    name: string;
    url: string;
  };
  [key: string]: unknown;
}

interface SeoProps {
  title: string;
  description: string;
  path?: string;
  jsonLd?: JsonLdWebPage;
}

function setMeta(name: string, content: string, attr = 'name') {
  let el = document.querySelector(`meta[${attr}="${name}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, name);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export function buildWebPageSchema(
  name: string,
  description: string,
  path: string,
): JsonLdWebPage {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name,
    description,
    url: `${SITE_URL}${path}`,
    publisher: {
      '@type': 'Organization',
      name: ORG_NAME,
      url: SITE_URL,
    },
  };
}

const SCRIPT_ID = 'jsonld-legal-schema';

export function Seo({ title, description, path = '', jsonLd }: SeoProps) {
  useEffect(() => {
    const prevTitle = document.title;
    document.title = title;

    setMeta('description', description);
    setMeta('og:title', title, 'property');
    setMeta('og:description', description, 'property');
    if (path) setMeta('og:url', `${SITE_URL}${path}`, 'property');
    setMeta('twitter:title', title, 'name');
    setMeta('twitter:description', description, 'name');

    const existing = document.getElementById(SCRIPT_ID);
    if (existing) existing.remove();

    if (jsonLd) {
      const script = document.createElement('script');
      script.type = 'application/ld+json';
      script.id = SCRIPT_ID;
      script.text = JSON.stringify(jsonLd);
      document.head.appendChild(script);
    }

    return () => {
      document.title = prevTitle;
      const s = document.getElementById(SCRIPT_ID);
      if (s) s.remove();
    };
  }, [title, description, path, jsonLd]);

  return null;
}
