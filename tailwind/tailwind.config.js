/**
 * Tailwind CLI config for CineNova's compiled production stylesheet.
 * Scans every backend PHP template for the utility classes actually
 * used (including bracket arbitrary-value classes like w-[1.125rem])
 * and outputs a static client/src/css/tailwind.css — no runtime JIT
 * compiler is shipped to the browser (unlike the Play CDN script
 * this replaces).
 *
 * Rebuild after changing/adding Tailwind classes in any template:
 *   npx tailwindcss -c client/tailwind/tailwind.config.js \
 *       -i client/tailwind/tailwind-input.css \
 *       -o client/src/css/tailwind.css --minify
 */
module.exports = {
  content: [
    '../index.html',
    '../src/**/*.{js,jsx}',
  ],
  theme: {
    extend: {},
  },
  plugins: [],
};
