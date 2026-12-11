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
      fontFamily: { sans: ['Montserrat', 'ui-sans-serif', 'system-ui', 'sans-serif'] },
      colors: {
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
        success: { DEFAULT: v('success'), soft: v('success-soft') },
        warning: { DEFAULT: v('warning'), soft: v('warning-soft') },
        danger: { DEFAULT: v('danger'), soft: v('danger-soft') },
        violet: { DEFAULT: v('violet'), soft: v('violet-soft') },
        peach: { DEFAULT: v('peach'), soft: v('peach-soft') },
        lime: { DEFAULT: v('lime'), soft: v('lime-soft') },
        hero: { DEFAULT: v('hero'), foreground: v('hero-foreground'), glow: v('hero-glow') },
      },
      borderRadius: { lg: '1rem', xl: '1.25rem', '2xl': '1.5rem', md: '0.75rem', sm: '0.5rem' },
      boxShadow: {
        soft: '0 1px 2px rgb(16 16 16 / 0.04), 0 4px 16px -4px rgb(16 16 16 / 0.06)',
        lift: '0 2px 4px rgb(16 16 16 / 0.05), 0 12px 32px -8px rgb(16 16 16 / 0.12)',
        orange: '0 6px 18px -6px rgb(255 90 31 / 0.55), inset 0 1px 0 rgb(255 255 255 / 0.25)',
      },
      backgroundImage: {
        'orange-grad': 'linear-gradient(180deg, #FF7A3D 0%, #F2520F 100%)',
        'orange-card': 'radial-gradient(120% 90% at 85% 10%, #FF9A5C 0%, #FF5A1F 38%, #E2430A 70%, #B8320A 100%)',
        'green-bar': 'linear-gradient(90deg, #1DBF73 0%, #3BE08F 100%)',
        'orange-bar': 'repeating-linear-gradient(135deg, rgb(255 255 255 / .14) 0 6px, transparent 6px 12px), linear-gradient(90deg, #FF8A4C 0%, #F2520F 100%)',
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
