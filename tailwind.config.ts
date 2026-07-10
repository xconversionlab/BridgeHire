import type { Config } from 'tailwindcss'

/**
 * BridgeHire design tokens.
 * Palette (PRD §UI/UX bar: "trust blues/greens + accent"):
 *   Bridge Blue  hsl(224 72% 46%)  — primary actions, links, focus
 *   Ink          hsl(218 42% 12%)  — text / dark surfaces
 *   Paper        hsl(214 45% 98%)  — app background
 *   Verified     hsl(160 84% 30%)  — verified badges, "Joined"
 *   Signal Amber hsl(32 95% 44%)   — interviews / attention
 *   Offer Violet hsl(262 60% 48%)  — offer stages
 * Type: Inter Variable (UI/body) + Bricolage Grotesque Variable (display).
 */
const config: Config = {
  darkMode: ['class'],
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    container: { center: true, padding: '1rem', screens: { '2xl': '1280px' } },
    extend: {
      fontFamily: {
        sans: ['InterVariable', 'Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        display: ['Bricolage Grotesque Variable', 'InterVariable', 'system-ui', 'sans-serif'],
      },
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: { DEFAULT: 'hsl(var(--primary))', foreground: 'hsl(var(--primary-foreground))' },
        secondary: { DEFAULT: 'hsl(var(--secondary))', foreground: 'hsl(var(--secondary-foreground))' },
        destructive: { DEFAULT: 'hsl(var(--destructive))', foreground: 'hsl(var(--destructive-foreground))' },
        muted: { DEFAULT: 'hsl(var(--muted))', foreground: 'hsl(var(--muted-foreground))' },
        accent: { DEFAULT: 'hsl(var(--accent))', foreground: 'hsl(var(--accent-foreground))' },
        popover: { DEFAULT: 'hsl(var(--popover))', foreground: 'hsl(var(--popover-foreground))' },
        card: { DEFAULT: 'hsl(var(--card))', foreground: 'hsl(var(--card-foreground))' },
        success: { DEFAULT: 'hsl(var(--success))', foreground: 'hsl(var(--success-foreground))' },
        warning: { DEFAULT: 'hsl(var(--warning))', foreground: 'hsl(var(--warning-foreground))' },
        ink: 'hsl(218 42% 12%)',
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
      boxShadow: {
        card: '0 1px 2px 0 hsl(220 40% 20% / 0.05), 0 1px 4px -1px hsl(220 40% 20% / 0.06)',
        pop: '0 8px 24px -6px hsl(222 47% 20% / 0.16), 0 2px 8px -2px hsl(222 47% 20% / 0.08)',
      },
      keyframes: {
        'fade-in-up': {
          from: { opacity: '0', transform: 'translateY(6px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        shimmer: { '100%': { transform: 'translateX(100%)' } },
        'span-grow': { from: { transform: 'scaleX(0)' }, to: { transform: 'scaleX(1)' } },
      },
      animation: {
        'fade-in-up': 'fade-in-up 0.35s ease-out both',
        'span-grow': 'span-grow 0.6s cubic-bezier(0.22, 1, 0.36, 1) both',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
}

export default config
