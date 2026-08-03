import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck, FileText, Lock, Cpu, ArrowRight } from 'lucide-react';
import { Seo, buildWebPageSchema } from '../components/Common/Seo';
import { Footer } from '../components/Common/Footer';
import { LEGAL_META } from '../utils/legalConfig';
import { useTheme } from '../contexts/ThemeContext';

const { legal: META } = LEGAL_META;

const CARDS = [
  {
    icon: ShieldCheck,
    title: 'Legal Disclaimer',
    summary:
      'PromptStudios℠ is an AI prompt optimization platform. All prompts, templates, and outputs are provided for informational purposes only and do not constitute legal, financial, investment, or other professional advice.',
    to: '/legal#disclaimer',
    label: 'Read Disclaimer',
    color: '#00E5FF',
    colorBg: 'rgba(0,229,255,0.08)',
    colorBorder: 'rgba(0,229,255,0.2)',
  },
  {
    icon: FileText,
    title: 'Terms of Use',
    summary:
      'Your use of PromptStudios℠ is governed by our Terms of Use, which outline eligibility, acceptable use, subscriptions, intellectual property rights, disclaimers, dispute resolution, and other legal conditions.',
    to: '/terms',
    label: 'Read Terms',
    color: '#39FF14',
    colorBg: 'rgba(57,255,20,0.08)',
    colorBorder: 'rgba(57,255,20,0.2)',
  },
  {
    icon: Lock,
    title: 'Privacy Policy',
    summary:
      'Our Privacy Policy explains what information we collect, how we use it, when it may be shared, how long it is retained, and what rights users may have under applicable privacy laws.',
    to: '/privacy',
    label: 'Read Privacy Policy',
    color: '#B030FF',
    colorBg: 'rgba(176,48,255,0.08)',
    colorBorder: 'rgba(176,48,255,0.2)',
  },
  {
    icon: Cpu,
    title: 'AI Disclosure',
    summary:
      'PromptStudios℠ interacts with third-party AI systems. Outputs may vary, contain errors, or be unsuitable for certain uses. Users are responsible for validating all outputs before relying on them.',
    to: '/ai-disclosure',
    label: 'Read AI Disclosure',
    color: '#FF6B35',
    colorBg: 'rgba(255,107,53,0.08)',
    colorBorder: 'rgba(255,107,53,0.2)',
  },
] as const;

export function Legal() {
  const jsonLd = buildWebPageSchema(META.title, META.description, META.path);
  const { theme } = useTheme();

  const logoBackground =
    (theme || 'dark') === 'light'
      ? '/PromptStudios_Logo_Horizontal_White_Neon_Border.png'
      : '/PromptStudios%E2%84%A0_Logo_Horizontal_Website_Background_Black.png';

  return (
    <>
      <Seo title={META.title} description={META.description} path={META.path} jsonLd={jsonLd} />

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
            <div className="w-24" />
          </div>
        </header>

        <div
          id="disclaimer"
          className="border-b border-border-subtle"
          style={{ background: 'rgba(255,255,255,0.01)' }}
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
            <p className="text-xs font-mono uppercase tracking-widest mb-3" style={{ color: '#00E5FF' }}>
              PromptStudios℠ Legal
            </p>
            <h1 className="text-3xl lg:text-4xl font-display font-bold text-text-primary mb-4 leading-tight">
              Legal Information
            </h1>
            <p className="text-sm font-mono text-text-secondary leading-relaxed max-w-2xl mb-6">
              Legal information for PromptStudios℠, including our platform disclaimer, terms of use, privacy policy, and AI disclosure.
            </p>
            <p className="text-sm font-mono text-text-muted leading-relaxed max-w-2xl">
              PromptStudios℠ operates in an evolving AI environment. Because our platform helps structure and optimize interactions with third-party AI systems, we provide layered legal disclosures so users can better understand platform boundaries, data handling, and responsibility allocation.
            </p>
          </div>
        </div>

        <main className="flex-1 py-10 lg:py-14">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {CARDS.map((card) => {
                const Icon = card.icon;
                return (
                  <div
                    key={card.title}
                    className="rounded-2xl p-7 flex flex-col gap-5 transition-all duration-200"
                    style={{
                      background: 'rgba(255,255,255,0.02)',
                      border: '1px solid rgba(255,255,255,0.07)',
                    }}
                    onMouseEnter={(e) => {
                      (e.currentTarget as HTMLDivElement).style.background = 'rgba(255,255,255,0.035)';
                      (e.currentTarget as HTMLDivElement).style.borderColor = 'rgba(255,255,255,0.12)';
                    }}
                    onMouseLeave={(e) => {
                      (e.currentTarget as HTMLDivElement).style.background = 'rgba(255,255,255,0.02)';
                      (e.currentTarget as HTMLDivElement).style.borderColor = 'rgba(255,255,255,0.07)';
                    }}
                  >
                    <div className="flex items-start gap-4">
                      <div
                        className="flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center"
                        style={{ background: card.colorBg, border: `1px solid ${card.colorBorder}` }}
                      >
                        <Icon size={18} style={{ color: card.color }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h2 className="text-base font-display font-bold text-text-primary mb-2">
                          {card.title}
                        </h2>
                        <p className="text-xs font-mono text-text-secondary leading-relaxed">
                          {card.summary}
                        </p>
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <Link
                        to={card.to}
                        className="inline-flex items-center gap-1.5 text-xs font-display font-semibold px-4 py-2 rounded-lg transition-all duration-150"
                        style={{
                          color: card.color,
                          background: card.colorBg,
                          border: `1px solid ${card.colorBorder}`,
                        }}
                        onMouseEnter={(e) => {
                          (e.currentTarget as HTMLAnchorElement).style.opacity = '0.8';
                        }}
                        onMouseLeave={(e) => {
                          (e.currentTarget as HTMLAnchorElement).style.opacity = '1';
                        }}
                      >
                        {card.label}
                        <ArrowRight size={12} />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>

            <div
              className="mt-8 rounded-2xl p-6"
              style={{
                background: 'rgba(255,255,255,0.015)',
                border: '1px solid rgba(255,255,255,0.06)',
              }}
            >
              <p className="text-xs font-mono text-text-muted leading-relaxed">
                <strong className="text-text-secondary font-semibold">Questions about these policies?</strong>{' '}
                Contact our team at{' '}
                <a href="mailto:support@promptstudios.org" className="text-primary hover:opacity-80 transition-opacity underline underline-offset-2">
                  support@promptstudios.org
                </a>
                . We are committed to transparency about how PromptStudios℠ operates and handles your data.
              </p>
            </div>
            <p className="mt-6 text-xs font-mono text-center" style={{ color: 'var(--color-text-muted)', opacity: 0.45 }}>
              PromptStudios℠ is operated by Poplar Equity Group, LLC.
            </p>
          </div>
        </main>
        <Footer />
      </div>
    </>
  );
}
