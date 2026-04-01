/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        primary: '#ee2a7b',
        secondary: '#6228d7',
        background: 'rgb(var(--background))',
        card: 'rgb(var(--card))',
        border: 'rgb(var(--border))',
      },
      fontFamily: {
        sans: ['var(--font-jakarta)', 'Plus Jakarta Sans', 'system-ui', 'sans-serif'],
      },
      keyframes: {
        'slide-up': {
          'from': { transform: 'translateY(100%)', opacity: '0' },
          'to': { transform: 'translateY(0)', opacity: '1' }
        },
        'gradient-shift': {
          '0%, 100%': { 
            backgroundPosition: '0% 50%'
          },
          '50%': { 
            backgroundPosition: '100% 50%'
          }
        }
      },
      animation: {
        'slide-up': 'slide-up 0.3s ease-out forwards',
        'gradient-shift': 'gradient-shift 3s ease infinite',
      },
      backgroundSize: {
        '200%': '200%',
      }
    },
  },
  plugins: [],
}

