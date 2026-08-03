/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: 'var(--color-primary)',
        secondary: 'var(--color-secondary)',
        accent: 'var(--color-accent)',
        'bg-base': 'var(--color-bg)',
        'bg-surface': 'var(--color-bg-surface)',
        'bg-elevated': 'var(--color-bg-elevated)',
        'text-primary': 'var(--color-text)',
        'text-secondary': 'var(--color-text-secondary)',
        'text-muted': 'var(--color-text-muted)',
        'border-base': 'var(--color-border)',
        'border-subtle': 'var(--color-border-subtle)',
        neon: {
          cyan: '#00E5FF',
          purple: '#B030FF',
          green: '#39FF14',
          pink: '#FF2D78',
          orange: '#FF6B35',
          amber: '#FFB800',
          dark: '#0A0A0F',
          bg: '#13131C',
          text: '#F0F0FF',
          sub: '#B8B8D8',
          muted: '#7070A0',
        },
      },
      fontFamily: {
        display: ['Space Grotesk', 'sans-serif'],
        mono: ['"DM Mono"', 'monospace'],
        code: ['"Fira Code"', 'monospace'],
      },
      boxShadow: {
        glow: '0 0 20px var(--color-primary-glow)',
        'glow-sm': '0 0 10px var(--color-primary-glow)',
        'glow-accent': '0 0 20px var(--color-accent-glow)',
        'neon-cyan': '0 0 20px rgba(0,229,255,0.6), 0 0 40px rgba(0,229,255,0.3)',
        'neon-cyan-lg': '0 0 30px rgba(0,229,255,0.85), 0 0 60px rgba(0,229,255,0.45)',
        'neon-purple': '0 0 20px rgba(176,48,255,0.65), 0 0 40px rgba(176,48,255,0.3)',
        'neon-green': '0 0 20px rgba(57,255,20,0.65), 0 0 40px rgba(57,255,20,0.3)',
        'neon-pink': '0 0 20px rgba(255,45,120,0.65), 0 0 40px rgba(255,45,120,0.3)',
      },
      animation: {
        'glow-pulse': 'glowPulse 2s ease-in-out infinite',
        'fade-in': 'fadeIn 0.2s ease-out',
        'slide-up': 'slideUp 0.25s ease-out',
        'slide-in-left': 'slideInLeft 0.25s ease-out',
        'blink': 'blink 1s step-end infinite',
        'spin-slow': 'spin 2s linear infinite',
        'pulse-neon': 'pulseNeon 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
      keyframes: {
        glowPulse: {
          '0%, 100%': { boxShadow: '0 0 20px var(--color-primary-glow)' },
          '50%': { boxShadow: '0 0 40px var(--color-primary-glow)' },
        },
        pulseNeon: {
          '0%, 100%': { opacity: '1', boxShadow: '0 0 8px rgba(0,200,255,0.4)' },
          '50%': { opacity: '.8', boxShadow: '0 0 20px rgba(0,200,255,0.7)' },
        },
        fadeIn: {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        slideUp: {
          from: { transform: 'translateY(12px)', opacity: '0' },
          to: { transform: 'translateY(0)', opacity: '1' },
        },
        slideInLeft: {
          from: { transform: 'translateX(-12px)', opacity: '0' },
          to: { transform: 'translateX(0)', opacity: '1' },
        },
        blink: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0' },
        },
      },
    },
  },
  plugins: [],
};
