export const LEGAL_CONTACT_EMAIL = 'support@promptstudios.org';
export const ORG_NAME = 'PromptStudios\u2120';
export const SITE_URL = 'https://promptstudios.org';

export const LEGAL_LAST_UPDATED = {
  terms: 'April 16, 2026',
  privacy: 'April 16, 2026',
  aiDisclosure: 'April 16, 2026',
  legal: 'April 16, 2026',
} as const;

export const LEGAL_META = {
  legal: {
    title: 'Legal | PromptStudios\u2120',
    description:
      'Legal information for PromptStudios\u2120, including platform disclaimer, terms of use, privacy policy, and AI disclosure.',
    path: '/legal',
  },
  terms: {
    title: 'Terms of Use | PromptStudios\u2120',
    description:
      'Review the PromptStudios\u2120 Terms of Use governing access to and use of the platform.',
    path: '/terms',
  },
  privacy: {
    title: 'Privacy Policy | PromptStudios\u2120',
    description:
      'Review the PromptStudios\u2120 Privacy Policy describing how information is collected, used, stored, and protected.',
    path: '/privacy',
  },
  aiDisclosure: {
    title: 'AI Disclosure | PromptStudios\u2120',
    description:
      'Learn how PromptStudios\u2120 uses AI-related systems, third-party providers, and associated output limitations.',
    path: '/ai-disclosure',
  },
} as const;
