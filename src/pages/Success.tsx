import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Sparkles, Library, ArrowRight } from 'lucide-react';
import { Footer } from '../components/Common/Footer';
import { useTheme } from '../contexts/ThemeContext';

export function Success() {
  const [visible, setVisible] = useState(false);
  const { theme } = useTheme();

  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 100);
    return () => clearTimeout(t);
  }, []);

  const logoBackground =
    (theme || 'dark') === 'light'
      ? '/PromptStudios_Logo_Horizontal_White_Neon_Border.png'
      : '/PromptStudios℠_Logo_Horizontal_Website_Background_Black.png';

  return (
    <div className="min-h-dvh bg-bg-base flex flex-col">
      <header className="flex-shrink-0 border-b border-border-base bg-bg-surface">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-center">
          <img
            src={logoBackground}
            alt="PromptStudios℠"
            className="h-7 w-auto object-contain"
          />
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-14">
        <div
          className="w-full max-w-lg text-center transition-all duration-700"
          style={{
            opacity: visible ? 1 : 0,
            transform: visible ? 'translateY(0)' : 'translateY(16px)',
          }}
        >
          <div className="flex justify-center mb-7">
            <div
              className="w-20 h-20 rounded-full flex items-center justify-center"
              style={{
                background: 'rgba(0,200,255,0.08)',
                border: '2px solid rgba(0,200,255,0.4)',
                boxShadow: '0 0 40px rgba(0,200,255,0.2)',
              }}
            >
              <CheckCircle2
                size={40}
                style={{ color: '#00C8FF' }}
                strokeWidth={1.5}
              />
            </div>
          </div>

          <h1 className="text-3xl font-display font-bold text-text-primary mb-3 tracking-tight">
            You're all set!
          </h1>
          <p className="text-sm font-mono text-text-muted mb-10 max-w-sm mx-auto leading-relaxed">
            Your subscription is active. Start engineering optimized prompts for 40+ AI platforms right now.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 justify-center mb-12">
            <Link
              to="/"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-display font-bold transition-all"
              style={{
                background: 'linear-gradient(135deg, #00C8FF, #39FF14)',
                color: '#000',
                boxShadow: '0 0 20px rgba(0,200,255,0.4)',
              }}
            >
              <Sparkles size={15} />
              Start Engineering Prompts
            </Link>
            <Link
              to="/account"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-display font-bold transition-all"
              style={{
                background: 'transparent',
                color: '#00C8FF',
                border: '1px solid rgba(0,200,255,0.4)',
              }}
            >
              Manage Account
              <ArrowRight size={14} />
            </Link>
          </div>

          <div
            className="rounded-2xl p-6 text-left"
            style={{
              background: 'rgba(0,200,255,0.04)',
              border: '1px solid rgba(0,200,255,0.15)',
            }}
          >
            <h3 className="text-xs font-display font-bold text-text-primary uppercase tracking-wider mb-4 flex items-center gap-2">
              <Library size={13} style={{ color: '#00C8FF' }} />
              What to do next
            </h3>
            <ul className="flex flex-col gap-3">
              {[
                'Explore 30+ prompt templates across all modes',
                'Select a platform — ChatGPT, Claude, Midjourney, and more',
                'Use the Evolve button to iteratively refine your prompts',
                'Save your best prompts to your personal library',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm font-mono text-text-secondary">
                  <span
                    className="mt-0.5 w-1.5 h-1.5 rounded-full flex-shrink-0"
                    style={{ background: '#00C8FF', boxShadow: '0 0 6px rgba(0,200,255,0.6)' }}
                  />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
