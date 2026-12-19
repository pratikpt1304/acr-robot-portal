/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Display"', '"SF Pro Text"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"SF Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      colors: {
        surface: {
          0: '#000000',
          1: '#0c0c0f',
          2: '#16161b',
          3: '#222229',
        },
        apple: {
          blue: '#0A84FF',
          red: '#FF453A',
          orange: '#FF9F0A',
          green: '#30D158',
        },
      },
    },
  },
  plugins: [],
};
