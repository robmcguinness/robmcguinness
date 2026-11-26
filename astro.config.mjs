import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, fontProviders } from 'astro/config';
import { SITE_URL } from './src/constants.mjs';

export default defineConfig({
  compressHTML: true,
  fonts: [
    {
      cssVariable: '--font-inter',
      fallbacks: ['sans-serif'],
      name: 'Inter',
      provider: fontProviders.google(),
      styles: ['normal', 'italic'],
      subsets: ['latin'],
      weights: [400, 500, 600, 700],
    },
    {
      cssVariable: '--font-jetbrains',
      fallbacks: ['monospace'],
      name: 'JetBrains Mono',
      provider: fontProviders.google(),
      styles: ['normal'],
      subsets: ['latin'],
      weights: [400, 500, 700],
    },
  ],
  integrations: [
    sitemap(),
    mdx({
      optimize: true,
      syntaxHighlight: 'shiki',
    }),
  ],
  markdown: {
    shikiConfig: {
      theme: 'aurora-x',
    },
  },
  output: 'static',
  site: SITE_URL,
  srcDir: './src',
  trailingSlash: 'never',
  vite: {
    plugins: [
      tailwindcss({
        applyBaseStyles: true,
      }),
    ],
  },
});
