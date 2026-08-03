import { Link } from 'react-router-dom';
import { useTheme } from '../../contexts/ThemeContext';

const LEGAL_LINKS = [
  { label: 'Legal Disclaimer', to: '/legal' },
  { label: 'Terms of Use', to: '/terms' },
  { label: 'Privacy Policy', to: '/privacy' },
  { label: 'AI Disclosure', to: '/ai-disclosure' },
] as const;

const YEAR = new Date().getFullYear();

const LINK_STYLE: React.CSSProperties = {
  color: 'var(--color-text-muted)',
  transition: 'color 0.15s ease',
};

export function Footer() {
  const { theme } = useTheme();

  const logoBackground =
    (theme || 'dark') === 'light'
      ? '/PromptStudios_Logo_Horizontal_White_Neon_Border.png'
      : '/PromptStudios%E2%84%A0_Logo_Horizontal_Website_Background_Black.png';

  return (
    <footer
      className="flex-shrink-0 border-t border-border-subtle"
      style={{ background: 'rgba(255,255,255,0.01)' }}
      aria-label="Site footer"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 lg:py-10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-6">
          <div className="space-y-3">
            <Link to="/" className="inline-block transition-opacity hover:opacity-75 focus-visible:outline-none focus-visible:opacity-75">
              <img
                src={logoBackground}
                alt="PromptStudios℠"
                className="h-12 w-auto object-contain opacity-100"
              />
            </Link>
            <p className="text-xs font-mono leading-relaxed max-w-xs" style={{ color: 'var(--color-text-muted)' }}>
              PromptStudios℠ is an AI prompt optimization platform designed to help users generate, refine, and optimize prompts across third-party AI systems.
            </p>
          </div>

          <div className="space-y-3">
            <p
              className="text-xs font-mono uppercase tracking-widest"
              style={{ color: '#00E5FF' }}
            >
              Legal
            </p>
            <nav aria-label="Legal links">
              <ul className="space-y-2">
                {LEGAL_LINKS.map((link) => (
                  <li key={link.to}>
                    <Link
                      to={link.to}
                      className="text-xs font-mono transition-colors hover:text-text-secondary focus-visible:outline-none focus-visible:text-text-primary"
                      style={LINK_STYLE}
                      onMouseEnter={(e) => { (e.currentTarget as HTMLAnchorElement).style.color = 'var(--color-text-secondary)'; }}
                      onMouseLeave={(e) => { (e.currentTarget as HTMLAnchorElement).style.color = 'var(--color-text-muted)'; }}
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          <div className="space-y-3">
            <p
              className="text-xs font-mono uppercase tracking-widest"
              style={{ color: '#00E5FF' }}
            >
              Support
            </p>
            <ul className="space-y-2">
              <li>
                <a
                  href="mailto:support@promptstudios.org"
                  className="text-xs font-mono transition-colors"
                  style={LINK_STYLE}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLAnchorElement).style.color = 'var(--color-text-secondary)'; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLAnchorElement).style.color = 'var(--color-text-muted)'; }}
                >
                  support@promptstudios.org
                </a>
              </li>
              <li>
                <Link
                  to="/pricing"
                  className="text-xs font-mono transition-colors"
                  style={LINK_STYLE}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLAnchorElement).style.color = 'var(--color-text-secondary)'; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLAnchorElement).style.color = 'var(--color-text-muted)'; }}
                >
                  Pricing &amp; Plans
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div
          className="mt-8 pt-6 border-t flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
          style={{ borderColor: 'rgba(255,255,255,0.05)' }}
        >
          <p className="text-xs font-mono" style={{ color: 'var(--color-text-muted)' }}>
            &copy; {YEAR} PromptStudios℠. All rights reserved.
          </p>
          <p className="text-xs font-mono leading-relaxed max-w-md" style={{ color: 'var(--color-text-muted)', opacity: 0.6 }}>
            All prompts, templates, and outputs are provided for informational purposes only and may require independent review before use.
          </p>
        </div>
        <div className="mt-4 text-center">
          <p className="text-xs font-mono" style={{ color: 'var(--color-text-muted)', opacity: 0.45 }}>
            PromptStudios℠ is a product of{' '}
            <a
              href="https://poplarequity.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-mono transition-colors hover:text-text-secondary focus-visible:outline-none focus-visible:text-text-primary"
              style={LINK_STYLE}
              onMouseEnter={(e) => { (e.currentTarget as HTMLAnchorElement).style.color = 'var(--color-text-secondary)'; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLAnchorElement).style.color = 'var(--color-text-muted)'; }}
            >
              Poplar Equity Group, LLC
            </a>
            .
          </p>
        </div>
      </div>
    </footer>
  );
}
