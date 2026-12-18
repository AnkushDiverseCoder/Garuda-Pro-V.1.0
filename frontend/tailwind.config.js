/** Garuda Pro design tokens — modelled on docs/design-inspiration/*.
 *  Colours live as CSS variables in src/index.css (light + .dark), so every
 *  component switches theme automatically. */
const v = (name) => `hsl(var(--${name}) / <alpha-value>)`

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    container: { center: true, padding: '1rem', screens: { '2xl': '1440px' } },
    extend: {
      fontFamily: { sans: ['Manrope', 'ui-sans-serif', 'system-ui', 'sans-serif'] },
      colors: {
        backdrop: v('backdrop'),
        background: v('background'),
        foreground: v('foreground'),
        card: { DEFAULT: v('card'), foreground: v('card-foreground') },
        popover: { DEFAULT: v('popover'), foreground: v('popover-foreground') },
        muted: { DEFAULT: v('muted'), foreground: v('muted-foreground') },
        border: v('border'),
        input: v('input'),
        ring: v('ring'),
        primary: { DEFAULT: v('primary'), foreground: v('primary-foreground'), soft: v('primary-soft') },
        ink: { DEFAULT: v('ink'), foreground: v('ink-foreground') },
        info: { DEFAULT: v('info'), soft: v('info-soft') },
        chart: { 1: v('chart-1'), 2: v('chart-2'), 3: v('chart-3'), 4: v('chart-4'), 5: v('chart-5'), 6: v('chart-6') },
        coral: { DEFAULT: v('coral'), soft: v('coral-soft') },
        sand: { DEFAULT: v('sand'), soft: v('sand-soft'), foreground: v('sand-foreground') },
        success: { DEFAULT: v('success'), soft: v('success-soft') },
        warning: { DEFAULT: v('warning'), soft: v('warning-soft') },
        danger: { DEFAULT: v('danger'), soft: v('danger-soft') },
        hero: { DEFAULT: v('hero'), foreground: v('hero-foreground'), glow: v('hero-glow'), muted: v('hero-muted') },
        pulse: { blue: v('pulse-blue'), violet: v('pulse-violet'), teal: v('pulse-teal') },
      },
      borderRadius: { lg: '1rem', xl: '1.25rem', '2xl': '1.75rem', '3xl': '2.25rem', md: '0.75rem', sm: '0.5rem' },
      boxShadow: {
        soft: '0 1px 2px rgb(40 32 20 / 0.03), 0 6px 20px -8px rgb(40 32 20 / 0.08)',
        lift: '0 2px 6px rgb(40 32 20 / 0.06), 0 18px 40px -12px rgb(40 32 20 / 0.18)',
        glow: '0 6px 18px -6px rgb(255 205 50 / 0.65), inset 0 1px 0 rgb(255 255 255 / 0.45)',
        knob: 'inset 0 1px 1px rgb(255 255 255 / .18), 0 4px 10px -2px rgb(0 0 0 / .45)',
      },
      backgroundImage: {
        'yellow-grad': 'linear-gradient(180deg, #FFE27A 0%, #FFCF2E 100%)',
        'coral-grad': 'linear-gradient(180deg, #FF8676 0%, #F4574A 100%)',
        'sand-card': 'linear-gradient(160deg, hsl(var(--sand)) 0%, hsl(var(--sand) / .85) 100%)',
        'yellow-bar': 'linear-gradient(90deg, #FFD43B 0%, #FFE58A 100%)',
        'coral-bar': 'linear-gradient(90deg, #F4574A 0%, #FF8A70 100%)',
        'ink-bar': 'linear-gradient(90deg, #2B2B2B 0%, #3A3A3A 100%)',
      },
      keyframes: {
        'fade-in': { from: { opacity: 0, transform: 'translateY(4px)' }, to: { opacity: 1, transform: 'none' } },
        glow: { '0%,100%': { opacity: 0.55 }, '50%': { opacity: 1 } },
        ticker: { from: { transform: 'translateX(0)' }, to: { transform: 'translateX(-50%)' } },
      },
      animation: {
        'fade-in': 'fade-in .18s ease-out',
        glow: 'glow 4s ease-in-out infinite',
        ticker: 'ticker 40s linear infinite',
      },
    },
  },
  plugins: [],
}
