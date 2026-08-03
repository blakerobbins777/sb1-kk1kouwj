import { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Clock } from 'lucide-react';
import { Seo, buildWebPageSchema } from '../Common/Seo';
import { Footer } from '../Common/Footer';
import type { LegalSection } from './LegalAccordion';
import { useTheme } from '../../contexts/ThemeContext';

interface NavLink {
  number: string;
  title: string;
  anchor: string;
}

interface LegalPageLayoutProps {
  pageTitle: string;
  subtitle: string;
  lastUpdated?: string;
  seoTitle: string;
  seoDescription: string;
  seoPath: string;
  sections?: LegalSection[];
  children: ReactNode;
}

function buildNavLinks(sections: LegalSection[]): NavLink[] {
  return sections.map((s) => ({
    number: s.number,
    title: s.title,
    anchor: s.id ?? s.number.replace(/\s/g, '-').toLowerCase(),
  }));
}

export function LegalPageLayout({
  pageTitle,
  subtitle,
  lastUpdated,
  seoTitle,
  seoDescription,
  seoPath,
  sections,
  children,
}: LegalPageLayoutProps) {
  const navLinks = sections ? buildNavLinks(sections) : [];
  const jsonLd = buildWebPageSchema(seoTitle, seoDescription, seoPath);
  const { theme } = useTheme();

  const logoBackground =
    (theme || 'dark') === 'light'
      ? '/PromptStudios_Logo_Horizontal_White_Neon_Border.png'
      : '/PromptStudios%E2%84%A0_Logo_Horizontal_Website_Background_Black.png';

  const handleAnchorClick = (anchor: string) => {
    const el = document.getElementById(anchor);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <>
      <Seo
        title={seoTitle}
        description={seoDescription}
        path={seoPath}
        jsonLd={jsonLd}
      />

      <div className="min-h-dvh bg-bg-base flex flex-col">
        <header className="flex-shrink-0 border-b border-border-base bg-bg-surface">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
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
            <Link
              to="/legal"
              className="text-xs font-mono text-text-muted hover:text-text-primary transition-colors"
            >
              Legal Hub
            </Link>
          </div>
        </header>

        <div
          className="border-b border-border-subtle"
          style={{ background: 'rgba(255,255,255,0.01)' }}
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 lg:py-14">
            <div className="max-w-2xl">
              <p className="text-xs font-mono uppercase tracking-widest mb-3" style={{ color: '#00E5FF' }}>
                PromptStudios℠ Legal
              </p>
              <h1 className="text-3xl lg:text-4xl font-display font-bold text-text-primary mb-3 leading-tight">
                {pageTitle}
              </h1>
              <p className="text-sm font-mono text-text-secondary leading-relaxed mb-4 max-w-xl">
                {subtitle}
              </p>
              {lastUpdated && (
                <div className="flex items-center gap-1.5 text-xs font-mono text-text-muted">
                  <Clock size={11} />
                  Last updated: {lastUpdated}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex-1 py-8 lg:py-12">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            {navLinks.length > 0 ? (
              <div className="flex gap-8 lg:gap-12 items-start">
                <main className="flex-1 min-w-0">
                  {children}
                </main>

                <aside className="hidden lg:block flex-shrink-0 w-52 sticky top-6 self-start">
                  <p className="text-xs font-mono uppercase tracking-widest text-text-muted mb-3 px-1">
                    Sections
                  </p>
                  <nav aria-label="Page sections">
                    <ul className="space-y-0.5">
                      {navLinks.map((link) => (
                        <li key={link.anchor}>
                          <button
                            onClick={() => handleAnchorClick(link.anchor)}
                            className="w-full flex items-start gap-2.5 px-2.5 py-2 rounded-lg text-left group transition-colors"
                            style={{ background: 'transparent' }}
                            onMouseEnter={(e) => {
                              (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.04)';
                            }}
                            onMouseLeave={(e) => {
                              (e.currentTarget as HTMLButtonElement).style.background = 'transparent';
                            }}
                          >
                            <span
                              className="flex-shrink-0 text-xs font-mono font-bold mt-0.5 w-5 text-right leading-none"
                              style={{ color: '#00E5FF' }}
                            >
                              {link.number}
                            </span>
                            <span className="text-xs font-mono text-text-muted group-hover:text-text-secondary transition-colors leading-snug">
                              {link.title}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </nav>
                </aside>
              </div>
            ) : (
              <main className="max-w-3xl">
                {children}
              </main>
            )}
          </div>
        </div>
        <Footer />
      </div>
    </>
  );
}
